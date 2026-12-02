import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { ROLES } from '../constants/enums.js';
import { User } from '../models/User.js';

const phone = process.env.ADMIN_PHONE || '+919999999999';
const name = process.env.ADMIN_NAME || 'ChowkConnect Admin';

const run = async () => {
  await connectDatabase();
  const admin = await User.findOneAndUpdate(
    { phone },
    {
      $set: {
        name,
        role: ROLES.ADMIN,
        isActive: true,
        isBlocked: false,
        phoneVerifiedAt: new Date(),
      },
    },
    { upsert: true, new: true, runValidators: true }
  );

  console.log(`Admin ready: ${admin.phone} (${admin._id})`);
  await disconnectDatabase();
};

run().catch((err) => {
  console.error('Failed to seed admin:', err);
  process.exit(1);
});
