import { useState } from 'react';
import { FileCheck2, ShieldAlert, Upload } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractApiErrorMessage, workerApi } from '../../services/api';

export const WorkerVerificationPage = () => {
  const { profile, setProfile } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [docType, setDocType] = useState('AADHAAR');
  const [docNumber, setDocNumber] = useState('');
  const [frontFile, setFrontFile] = useState(null);
  const [backFile, setBackFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!frontFile) {
      toast.error('Please upload the front image or PDF of your ID document');
      return;
    }
    if (docNumber.trim().length < 4) {
      toast.error('Please enter your ID number');
      return;
    }

    setSubmitting(true);
    try {
      const res = await workerApi.uploadIdentityDocument({
        docType,
        docNumber: docNumber.trim(),
        front: frontFile,
        back: backFile,
      });
      setProfile(res.data.profile);
      toast.success('ID submitted! Admin verification is now pending.');
      navigate('/worker/dashboard');
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to submit ID document'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <div className="card p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
            <FileCheck2 className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
              Identity Verification
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Your ID is stored privately and reviewed only by ChowkConnect admins.
            </p>
          </div>
        </div>

        {profile?.verificationStatus && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm dark:border-slate-800 dark:bg-slate-950">
            Current status: <strong>{profile.verificationStatus}</strong>
            {profile.identityDocument?.maskedNumber && (
              <span className="ml-2 text-slate-500">
                ({profile.identityDocument.docType} • {profile.identityDocument.maskedNumber})
              </span>
            )}
          </div>
        )}

        {!profile && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-800">
            <ShieldAlert className="h-5 w-5 shrink-0" />
            <span>Please complete your Worker Profile first before uploading your ID.</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div>
            <label className="block text-sm font-semibold">Document Type</label>
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="AADHAAR">Aadhaar Card</option>
              <option value="ESHARM_CARD">e-Shram Card</option>
              <option value="VOTER_ID">Voter ID</option>
              <option value="PAN">PAN Card</option>
              <option value="DRIVING_LICENSE">Driving License</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold">Document Number</label>
            <input
              type="text"
              value={docNumber}
              onChange={(e) => setDocNumber(e.target.value)}
              placeholder="Masked automatically after submission"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold">Front Side (Required)</label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setFrontFile(e.target.files?.[0] || null)}
                className="mt-1.5 block w-full text-sm file:mr-3 file:rounded-xl file:border-0 file:bg-brand-50 file:px-4 file:py-2.5 file:font-semibold file:text-brand-700"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold">Back Side (Optional)</label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setBackFile(e.target.files?.[0] || null)}
                className="mt-1.5 block w-full text-sm file:mr-3 file:rounded-xl file:border-0 file:bg-slate-100 file:px-4 file:py-2.5 file:font-semibold file:text-slate-700"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !profile}
            className="btn-primary min-h-[54px] w-full"
          >
            <Upload className="h-5 w-5" />
            <span>{submitting ? 'Uploading Document...' : 'Submit for Verification'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
