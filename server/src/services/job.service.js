import {
  ACCEPTANCE_MODE,
  APPLICATION_STATUS,
  BOOKING_STATUS,
  JOB_STATE_TRANSITIONS,
  JOB_STATUS,
  NOTIFICATION_TYPE,
  ROLES,
  VERIFICATION_STATUS,
} from '../constants/enums.js';
import { Booking } from '../models/Booking.js';
import { HirerProfile } from '../models/HirerProfile.js';
import { Job } from '../models/Job.js';
import { WorkerProfile } from '../models/WorkerProfile.js';
import { scheduleJobExpiryTask } from '../queues/index.js';
import { ApiError } from '../utils/ApiError.js';
import { recordAuditLog } from './audit.service.js';
import { dispatchNotification } from './notification.service.js';
import { toPublicWorkerView } from './worker.service.js';

export const canTransitionJob = (fromStatus, toStatus) => {
  const allowed = JOB_STATE_TRANSITIONS[fromStatus] || [];
  return allowed.includes(toStatus);
};

export const createJobAndNotifyWorkers = async ({ hirerUser, payload, req = null }) => {
  const workDate = new Date(payload.workDate);
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  if (workDate < startOfToday) {
    throw ApiError.badRequest('Work date cannot be in the past', 'INVALID_WORK_DATE');
  }

  const expiresAt = new Date(Date.now() + payload.expiresInHours * 3600 * 1000);

  const job = await Job.create({
    hirer: hirerUser._id,
    title: payload.title,
    description: payload.description || '',
    skill: payload.skill,
    workersNeeded: payload.workersNeeded,
    workersFilled: 0,
    wagePerDay: payload.wagePerDay,
    workDate,
    durationDays: payload.durationDays,
    startTimeSlot: payload.startTimeSlot || '09:00',
    location: payload.location,
    address: payload.address || {},
    searchRadiusKm: payload.searchRadiusKm || 10,
    acceptanceMode: payload.acceptanceMode || ACCEPTANCE_MODE.FIRST_ACCEPT_WINS,
    isDirectInvite: Boolean(payload.invitedWorkerId),
    invitedWorker: payload.invitedWorkerId || null,
    status: JOB_STATUS.OPEN,
    expiresAt,
  });

  await HirerProfile.findOneAndUpdate(
    { user: hirerUser._id },
    { $inc: { totalJobsPosted: 1 } }
  );

  // If direct invite to a trusted worker, notify them directly
  if (payload.invitedWorkerId) {
    await dispatchNotification({
      recipient: payload.invitedWorkerId,
      type: NOTIFICATION_TYPE.JOB_ALERT,
      title: `Direct Job Invite: ${job.title} (₹${job.wagePerDay}/day)`,
      body: `A hirer directly invited you for ${job.durationDays} day(s) of ${job.skill} work.`,
      data: {
        jobId: job._id.toString(),
        skill: job.skill,
        wagePerDay: job.wagePerDay,
        isDirectInvite: true,
      },
      dedupeKey: `job-direct-invite:${job._id}:${payload.invitedWorkerId}`,
      socketEvent: 'job:alert',
      socketPayload: {
        job: {
          id: job._id.toString(),
          title: job.title,
          skill: job.skill,
          wagePerDay: job.wagePerDay,
          durationDays: job.durationDays,
          workDate: job.workDate,
          acceptanceMode: job.acceptanceMode,
          address: job.address,
          isDirectInvite: true,
        },
      },
    });
  }

  // MongoDB 2dsphere geo-matching for verified, available workers with matching skill
  const matchedWorkers = await WorkerProfile.aggregate([
    {
      $geoNear: {
        near: job.location,
        distanceField: 'distanceMeters',
        maxDistance: job.searchRadiusKm * 1000,
        spherical: true,
        query: {
          verificationStatus: VERIFICATION_STATUS.VERIFIED,
          isAvailable: true,
          skills: job.skill,
          user: { $ne: hirerUser._id },
        },
      },
    },
    { $sort: { trustScore: -1, distanceMeters: 1 } },
    { $limit: 50 },
    { $project: { user: 1, displayName: 1, distanceMeters: 1 } },
  ]);

  await Promise.all(
    matchedWorkers.map((worker) => {
      const distanceKm = Math.round((worker.distanceMeters / 1000) * 10) / 10;
      return dispatchNotification({
        recipient: worker.user,
        type: NOTIFICATION_TYPE.JOB_ALERT,
        title: `New ${job.skill} job nearby (₹${job.wagePerDay}/day)`,
        body: `${job.title} • ${distanceKm} km away • ${job.durationDays} day(s)`,
        titleHi: `नज़दीक नया ${job.skill} काम (₹${job.wagePerDay}/दिन)`,
        bodyHi: `${job.title} • ${distanceKm} किमी दूर • ${job.durationDays} दिन`,
        data: {
          jobId: job._id.toString(),
          skill: job.skill,
          wagePerDay: job.wagePerDay,
          distanceKm,
          acceptanceMode: job.acceptanceMode,
        },
        dedupeKey: `job-alert:${job._id}:${worker.user}`,
        socketEvent: 'job:alert',
        socketPayload: {
          job: {
            id: job._id.toString(),
            title: job.title,
            skill: job.skill,
            wagePerDay: job.wagePerDay,
            durationDays: job.durationDays,
            workDate: job.workDate,
            acceptanceMode: job.acceptanceMode,
            address: job.address,
            distanceKm,
          },
        },
      });
    })
  );

  await scheduleJobExpiryTask({ jobId: job._id, expiresAt: job.expiresAt });

  await recordAuditLog({
    actor: hirerUser._id,
    actorRole: hirerUser.role,
    action: 'JOB_CREATED',
    entityType: 'Job',
    entityId: job._id,
    after: {
      skill: job.skill,
      workersNeeded: job.workersNeeded,
      wagePerDay: job.wagePerDay,
      matchedWorkersCount: matchedWorkers.length,
    },
    req,
  });

  return {
    job,
    matchedWorkersNotified: matchedWorkers.length,
  };
};

export const listNearbyJobsForWorker = async ({ workerUser, query }) => {
  const profile = await WorkerProfile.findOne({ user: workerUser._id }).lean();
  if (!profile) {
    throw ApiError.badRequest(
      'Please complete your worker profile first to view nearby jobs',
      'WORKER_PROFILE_REQUIRED'
    );
  }

  const coords =
    query.lng !== undefined && query.lat !== undefined
      ? [Number(query.lng), Number(query.lat)]
      : profile.location?.coordinates;

  if (!coords) {
    throw ApiError.badRequest('Location coordinates are required', 'LOCATION_REQUIRED');
  }

  const radiusKm = Number(query.radiusKm || profile.workingRadiusKm || 10);
  const page = Number(query.page || 1);
  const limit = Number(query.limit || 20);
  const skip = (page - 1) * limit;

  const isVerifiedWorker = profile.verificationStatus === VERIFICATION_STATUS.VERIFIED;

  const matchQuery = {
    status: JOB_STATUS.OPEN,
    expiresAt: { $gt: new Date() },
  };

  if (query.skill) {
    matchQuery.skill = query.skill;
  } else if (profile.skills?.length > 0) {
    matchQuery.skill = { $in: profile.skills };
  }

  if (query.minWage) {
    matchQuery.wagePerDay = { $gte: Number(query.minWage) };
  }

  const pipeline = [
    {
      $geoNear: {
        near: { type: 'Point', coordinates: coords },
        distanceField: 'distanceMeters',
        maxDistance: radiusKm * 1000,
        spherical: true,
        query: matchQuery,
      },
    },
    { $sort: { distanceMeters: 1, createdAt: -1 } },
    {
      $facet: {
        items: [{ $skip: skip }, { $limit: limit }],
        totalCount: [{ $count: 'count' }],
      },
    },
  ];

  const [agg] = await Job.aggregate(pipeline);
  const items = agg?.items || [];
  const total = agg?.totalCount?.[0]?.count || 0;

  const jobs = items.map((job) => {
    const myApp = (job.applications || []).find(
      (a) => a.worker.toString() === workerUser._id.toString()
    );
    return {
      ...job,
      distanceKm: Math.round((job.distanceMeters / 1000) * 10) / 10,
      myApplicationStatus: myApp?.status || null,
      canRespond: isVerifiedWorker && !myApp,
    };
  });

  return {
    isVerifiedWorker,
    verificationStatus: profile.verificationStatus,
    jobs,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

export const listHirerJobs = async ({ hirerId, status, page = 1, limit = 20 }) => {
  const filter = { hirer: hirerId };
  if (status) filter.status = status;
  const skip = (page - 1) * limit;

  const [jobs, total] = await Promise.all([
    Job.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Job.countDocuments(filter),
  ]);

  return {
    jobs,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

export const listWorkerApplications = async ({ workerId, page = 1, limit = 20 }) => {
  const filter = { 'applications.worker': workerId };
  const skip = (page - 1) * limit;

  const [jobs, total] = await Promise.all([
    Job.find(filter)
      .populate('hirer', 'name phone')
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Job.countDocuments(filter),
  ]);

  const items = jobs.map((job) => {
    const app = job.applications.find((a) => a.worker.toString() === workerId.toString());
    return {
      jobId: job._id,
      title: job.title,
      skill: job.skill,
      wagePerDay: job.wagePerDay,
      workDate: job.workDate,
      durationDays: job.durationDays,
      address: job.address,
      jobStatus: job.status,
      acceptanceMode: job.acceptanceMode,
      application: app,
      hirerName: job.hirer?.name || 'Hirer',
    };
  });

  return {
    applications: items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

export const getJobById = async ({ jobId, user }) => {
  const job = await Job.findById(jobId).populate('hirer', 'name').lean();
  if (!job) {
    throw ApiError.notFound('Job not found', 'JOB_NOT_FOUND');
  }

  const isOwner = job.hirer?._id?.toString() === user._id.toString() || user.role === ROLES.ADMIN;
  if (!isOwner) {
    // Only return current worker's own application status to non-owners
    const myApp = (job.applications || []).find(
      (a) => a.worker.toString() === user._id.toString()
    );
    return {
      ...job,
      applicationsCount: (job.applications || []).length,
      applications: myApp ? [myApp] : [],
    };
  }

  return job;
};

const ensureVerifiedWorker = async (workerUserId) => {
  const profile = await WorkerProfile.findOne({ user: workerUserId });
  if (!profile) {
    throw ApiError.badRequest('Complete your worker profile first', 'WORKER_PROFILE_REQUIRED');
  }
  if (profile.verificationStatus !== VERIFICATION_STATUS.VERIFIED) {
    throw ApiError.forbidden(
      'Your identity must be verified by an admin before accepting or applying to jobs',
      'WORKER_NOT_VERIFIED'
    );
  }
  return profile;
};

/**
 * FIRST_ACCEPT_WINS:
 * Uses atomic MongoDB findOneAndUpdate with $expr ($lt: [workersFilled, workersNeeded])
 * so concurrent acceptance requests cannot overbook a job.
 */
export const acceptJobFirstWins = async ({ jobId, workerUser, req = null }) => {
  const workerProfile = await ensureVerifiedWorker(workerUser._id);
  const now = new Date();

  const updatedJob = await Job.findOneAndUpdate(
    {
      _id: jobId,
      status: JOB_STATUS.OPEN,
      acceptanceMode: ACCEPTANCE_MODE.FIRST_ACCEPT_WINS,
      expiresAt: { $gt: now },
      hirer: { $ne: workerUser._id },
      $expr: { $lt: ['$workersFilled', '$workersNeeded'] },
      'applications.worker': { $ne: workerUser._id },
    },
    {
      $inc: { workersFilled: 1 },
      $push: {
        applications: {
          worker: workerUser._id,
          status: APPLICATION_STATUS.SELECTED,
          appliedAt: now,
          reviewedAt: now,
        },
      },
    },
    { new: true }
  );

  if (!updatedJob) {
    const existing = await Job.findById(jobId).lean();
    if (!existing) throw ApiError.notFound('Job not found', 'JOB_NOT_FOUND');
    if (existing.acceptanceMode !== ACCEPTANCE_MODE.FIRST_ACCEPT_WINS) {
      throw ApiError.badRequest(
        'This job requires applying for hirer selection',
        'INVALID_ACCEPTANCE_MODE'
      );
    }
    if (existing.expiresAt <= now || existing.status === JOB_STATUS.EXPIRED) {
      throw ApiError.conflict('This job posting has expired', 'JOB_EXPIRED');
    }
    if (existing.applications?.some((a) => a.worker.toString() === workerUser._id.toString())) {
      throw ApiError.conflict('You have already accepted this job', 'ALREADY_ACCEPTED');
    }
    if (existing.status !== JOB_STATUS.OPEN || existing.workersFilled >= existing.workersNeeded) {
      throw ApiError.conflict('Job positions are already filled', 'JOB_ALREADY_FILLED');
    }
    throw ApiError.conflict('Unable to accept job', 'ACCEPT_CONFLICT');
  }

  // Transition OPEN -> FILLED when all positions are filled
  if (updatedJob.workersFilled >= updatedJob.workersNeeded && updatedJob.status === JOB_STATUS.OPEN) {
    await Job.updateOne(
      { _id: updatedJob._id, status: JOB_STATUS.OPEN },
      { $set: { status: JOB_STATUS.FILLED } }
    );
    updatedJob.status = JOB_STATUS.FILLED;
  }

  const booking = await Booking.create({
    job: updatedJob._id,
    hirer: updatedJob.hirer,
    worker: workerUser._id,
    agreedWage: updatedJob.wagePerDay,
    durationDays: updatedJob.durationDays,
    totalAmount: updatedJob.wagePerDay * updatedJob.durationDays,
    workDate: updatedJob.workDate,
    location: updatedJob.location,
    status: BOOKING_STATUS.CONFIRMED,
  });

  await Promise.all([
    dispatchNotification({
      recipient: updatedJob.hirer,
      type: NOTIFICATION_TYPE.BOOKING_CONFIRMED,
      title: `Worker confirmed for "${updatedJob.title}"`,
      body: `${workerProfile.displayName} accepted your job (${updatedJob.workersFilled}/${updatedJob.workersNeeded} filled).`,
      titleHi: `"${updatedJob.title}" के लिए कामगार पक्का हुआ`,
      bodyHi: `${workerProfile.displayName} ने आपका काम स्वीकार किया (${updatedJob.workersFilled}/${updatedJob.workersNeeded} भरे)।`,
      data: { jobId: updatedJob._id.toString(), bookingId: booking._id.toString() },
      dedupeKey: `booking-confirmed-hirer:${booking._id}`,
      socketEvent: 'booking:confirmed',
      socketPayload: { bookingId: booking._id.toString(), jobId: updatedJob._id.toString() },
    }),
    dispatchNotification({
      recipient: workerUser._id,
      type: NOTIFICATION_TYPE.BOOKING_CONFIRMED,
      title: `Booking confirmed: ${updatedJob.title}`,
      body: `Confirmed for ${updatedJob.durationDays} day(s) at ₹${updatedJob.wagePerDay}/day.`,
      titleHi: `बुकिंग पक्की हुई: ${updatedJob.title}`,
      bodyHi: `₹${updatedJob.wagePerDay}/दिन पर ${updatedJob.durationDays} दिन के लिए बुकिंग पक्की।`,
      data: { jobId: updatedJob._id.toString(), bookingId: booking._id.toString() },
      dedupeKey: `booking-confirmed-worker:${booking._id}`,
      socketEvent: 'booking:confirmed',
      socketPayload: { bookingId: booking._id.toString(), jobId: updatedJob._id.toString() },
    }),
  ]);

  await recordAuditLog({
    actor: workerUser._id,
    actorRole: workerUser.role,
    action: 'JOB_ACCEPTED_FIRST_WINS',
    entityType: 'Booking',
    entityId: booking._id,
    after: { jobId: updatedJob._id.toString(), workersFilled: updatedJob.workersFilled },
    req,
  });

  return { job: updatedJob, booking };
};

export const applyForJobSelection = async ({ jobId, workerUser, proposedWage, note, req = null }) => {
  const workerProfile = await ensureVerifiedWorker(workerUser._id);
  const now = new Date();

  const updatedJob = await Job.findOneAndUpdate(
    {
      _id: jobId,
      status: JOB_STATUS.OPEN,
      acceptanceMode: ACCEPTANCE_MODE.HIRER_SELECTION,
      expiresAt: { $gt: now },
      hirer: { $ne: workerUser._id },
      'applications.worker': { $ne: workerUser._id },
    },
    {
      $push: {
        applications: {
          worker: workerUser._id,
          status: APPLICATION_STATUS.APPLIED,
          proposedWage: proposedWage || workerProfile.dailyRate,
          note: note || '',
          appliedAt: now,
        },
      },
    },
    { new: true }
  );

  if (!updatedJob) {
    const existing = await Job.findById(jobId).lean();
    if (!existing) throw ApiError.notFound('Job not found', 'JOB_NOT_FOUND');
    if (existing.acceptanceMode !== ACCEPTANCE_MODE.HIRER_SELECTION) {
      throw ApiError.badRequest(
        'This job uses instant accept instead of applications',
        'INVALID_ACCEPTANCE_MODE'
      );
    }
    if (existing.applications?.some((a) => a.worker.toString() === workerUser._id.toString())) {
      throw ApiError.conflict('You have already applied to this job', 'ALREADY_APPLIED');
    }
    throw ApiError.conflict('Job is no longer open for applications', 'JOB_NOT_OPEN');
  }

  await dispatchNotification({
    recipient: updatedJob.hirer,
    type: NOTIFICATION_TYPE.JOB_APPLICATION,
    title: `New applicant for "${updatedJob.title}"`,
    body: `${workerProfile.displayName} applied (Trust Score: ${workerProfile.trustScore}/100).`,
    titleHi: `"${updatedJob.title}" के लिए नया आवेदन`,
    bodyHi: `${workerProfile.displayName} ने आवेदन किया (विश्वास स्कोर: ${workerProfile.trustScore}/100)।`,
    data: { jobId: updatedJob._id.toString(), workerId: workerUser._id.toString() },
    dedupeKey: `job-app:${updatedJob._id}:${workerUser._id}`,
    socketEvent: 'job:application',
  });

  await recordAuditLog({
    actor: workerUser._id,
    actorRole: workerUser.role,
    action: 'JOB_APPLIED',
    entityType: 'Job',
    entityId: updatedJob._id,
    after: { proposedWage: proposedWage || workerProfile.dailyRate },
    req,
  });

  return updatedJob;
};

export const getJobApplicantsForHirer = async ({ jobId, hirerUser }) => {
  const job = await Job.findById(jobId).lean();
  if (!job) throw ApiError.notFound('Job not found', 'JOB_NOT_FOUND');

  if (job.hirer.toString() !== hirerUser._id.toString() && hirerUser.role !== ROLES.ADMIN) {
    throw ApiError.forbidden('Only the job owner can view applicants', 'FORBIDDEN');
  }

  const workerUserIds = (job.applications || []).map((a) => a.worker);
  const profiles = await WorkerProfile.find({ user: { $in: workerUserIds } }).lean();
  const profileMap = new Map(profiles.map((p) => [p.user.toString(), toPublicWorkerView(p)]));

  const applicants = (job.applications || []).map((app) => ({
    ...app,
    workerProfile: profileMap.get(app.worker.toString()) || null,
  }));

  return { job, applicants };
};

export const selectJobApplicant = async ({ jobId, workerId, hirerUser, req = null }) => {
  const existing = await Job.findById(jobId);
  if (!existing) throw ApiError.notFound('Job not found', 'JOB_NOT_FOUND');
  if (existing.hirer.toString() !== hirerUser._id.toString()) {
    throw ApiError.forbidden('Only the job owner can select applicants', 'FORBIDDEN');
  }

  const now = new Date();
  const updatedJob = await Job.findOneAndUpdate(
    {
      _id: jobId,
      hirer: hirerUser._id,
      status: JOB_STATUS.OPEN,
      $expr: { $lt: ['$workersFilled', '$workersNeeded'] },
      applications: {
        $elemMatch: {
          worker: workerId,
          status: APPLICATION_STATUS.APPLIED,
        },
      },
    },
    {
      $inc: { workersFilled: 1 },
      $set: {
        'applications.$.status': APPLICATION_STATUS.SELECTED,
        'applications.$.reviewedAt': now,
      },
    },
    { new: true }
  );

  if (!updatedJob) {
    throw ApiError.conflict(
      'Applicant could not be selected (job may be filled or applicant already reviewed)',
      'SELECTION_CONFLICT'
    );
  }

  if (updatedJob.workersFilled >= updatedJob.workersNeeded) {
    await Job.updateOne(
      { _id: updatedJob._id, status: JOB_STATUS.OPEN },
      { $set: { status: JOB_STATUS.FILLED } }
    );
    updatedJob.status = JOB_STATUS.FILLED;
  }

  const selectedApp = updatedJob.applications.find((a) => a.worker.toString() === workerId);
  const agreedWage = selectedApp?.proposedWage || updatedJob.wagePerDay;

  const booking = await Booking.create({
    job: updatedJob._id,
    hirer: updatedJob.hirer,
    worker: workerId,
    agreedWage,
    durationDays: updatedJob.durationDays,
    totalAmount: agreedWage * updatedJob.durationDays,
    workDate: updatedJob.workDate,
    location: updatedJob.location,
    status: BOOKING_STATUS.CONFIRMED,
  });

  await dispatchNotification({
    recipient: workerId,
    type: NOTIFICATION_TYPE.BOOKING_CONFIRMED,
    title: `You were selected for "${updatedJob.title}"`,
    body: `Your booking is confirmed at ₹${agreedWage}/day for ${updatedJob.durationDays} day(s).`,
    titleHi: `"${updatedJob.title}" के लिए आपका चयन हुआ`,
    bodyHi: `₹${agreedWage}/दिन पर ${updatedJob.durationDays} दिन के लिए आपकी बुकिंग पक्की है।`,
    data: { jobId: updatedJob._id.toString(), bookingId: booking._id.toString() },
    dedupeKey: `booking-selected:${booking._id}`,
    socketEvent: 'booking:confirmed',
    socketPayload: { bookingId: booking._id.toString(), jobId: updatedJob._id.toString() },
  });

  await recordAuditLog({
    actor: hirerUser._id,
    actorRole: hirerUser.role,
    action: 'HIRER_SELECTED_APPLICANT',
    entityType: 'Booking',
    entityId: booking._id,
    after: { jobId: updatedJob._id.toString(), workerId },
    req,
  });

  return { job: updatedJob, booking };
};

export const rejectJobApplicant = async ({ jobId, workerId, hirerUser }) => {
  const updated = await Job.findOneAndUpdate(
    {
      _id: jobId,
      hirer: hirerUser._id,
      applications: {
        $elemMatch: {
          worker: workerId,
          status: APPLICATION_STATUS.APPLIED,
        },
      },
    },
    {
      $set: {
        'applications.$.status': APPLICATION_STATUS.REJECTED,
        'applications.$.reviewedAt': new Date(),
      },
    },
    { new: true }
  );

  if (!updated) {
    throw ApiError.notFound('Pending applicant not found for this job', 'APPLICANT_NOT_FOUND');
  }

  return updated;
};

export const cancelJobPosting = async ({ jobId, user, reason, req = null }) => {
  const job = await Job.findById(jobId);
  if (!job) throw ApiError.notFound('Job not found', 'JOB_NOT_FOUND');

  if (job.hirer.toString() !== user._id.toString() && user.role !== ROLES.ADMIN) {
    throw ApiError.forbidden('Only the job owner or admin can cancel this job', 'FORBIDDEN');
  }

  if (!canTransitionJob(job.status, JOB_STATUS.CANCELLED)) {
    throw ApiError.conflict(
      `Cannot cancel job in '${job.status}' state`,
      'INVALID_STATE_TRANSITION'
    );
  }

  const prevStatus = job.status;
  job.status = JOB_STATUS.CANCELLED;
  job.cancelledBy = user._id;
  job.cancellationReason = reason;
  await job.save();

  // Cancel any CONFIRMED (not yet started) bookings for this job
  const affectedBookings = await Booking.find({
    job: job._id,
    status: BOOKING_STATUS.CONFIRMED,
  });

  if (affectedBookings.length > 0) {
    await Booking.updateMany(
      { job: job._id, status: BOOKING_STATUS.CONFIRMED },
      {
        $set: {
          status: BOOKING_STATUS.CANCELLED,
          cancelledAt: new Date(),
          cancelledBy: user._id,
          cancellationReason: reason,
        },
      }
    );

    await Promise.all(
      affectedBookings.map((b) =>
        dispatchNotification({
          recipient: b.worker,
          type: NOTIFICATION_TYPE.REMINDER,
          title: `Job cancelled: ${job.title}`,
          body: `The hirer cancelled this job. Reason: ${reason}`,
          titleHi: `काम रद्द हुआ: ${job.title}`,
          bodyHi: `नियोक्ता ने यह काम रद्द कर दिया। कारण: ${reason}`,
          data: { jobId: job._id.toString(), bookingId: b._id.toString() },
          dedupeKey: `job-cancelled:${job._id}:${b.worker}`,
          socketEvent: 'booking:cancelled',
        })
      )
    );
  }

  await recordAuditLog({
    actor: user._id,
    actorRole: user.role,
    action: 'JOB_CANCELLED',
    entityType: 'Job',
    entityId: job._id,
    before: { status: prevStatus },
    after: { status: job.status, reason },
    req,
  });

  return job;
};
