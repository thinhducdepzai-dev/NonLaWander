import { openGoogleReviewerStore } from '../library-google-auth.mjs';

const [action, subject, ...extra] = process.argv.slice(2);
const owner = process.env.NONLA_GOOGLE_OWNER_SUB?.trim();
try {
  if (!['grant', 'revoke'].includes(action) || !subject || extra.length) {
    throw new Error('Dùng npm run library:permission -- <grant|revoke> <ID Google của Thịnh>.');
  }
  if (!owner || subject !== owner) throw new Error('ID phải khớp NONLA_GOOGLE_OWNER_SUB của Thịnh.');
  const store = openGoogleReviewerStore(process.env.NONLA_LIBRARY_DB);
  try {
    store.setOwnerReviewPermission(owner, subject, action === 'grant');
    console.log(action === 'grant' ? 'Đã cấp library:review.' : 'Đã thu hồi library:review.');
  } finally {
    store.close();
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
