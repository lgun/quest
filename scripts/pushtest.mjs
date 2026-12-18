// Two-user test against the real Firestore project, mirroring src/firebase/cloud.ts. Cleans up after itself.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(new URL('../package.json', import.meta.url));
const { initializeApp, deleteApp } = await import(pathToFileURL(require.resolve('firebase/app')).href);
const { getAuth, signInAnonymously, deleteUser } = await import(pathToFileURL(require.resolve('firebase/auth')).href);
const F = await import(pathToFileURL(require.resolve('firebase/firestore')).href);
const { doc, collection, addDoc, updateDoc, deleteDoc, getDoc, setDoc, runTransaction, serverTimestamp, onSnapshot, query, where, getDocs } = F;

const config = {
  apiKey: 'AIzaSyDZxXJMF7mpBenO-7mojCpjZoUUalj_M0Y',
  authDomain: 'quest-8bb59.firebaseapp.com',
  projectId: 'quest-8bb59',
  appId: '1:337315275877:web:cdec8ea9b3196593b8928c',
};
const results = [];
const check = (name, ok, extra = '') => { results.push([ok ? 'PASS' : 'FAIL', name, extra]); console.log(ok ? 'PASS' : 'FAIL', name, extra); };
const denied = async (name, fn) => { try { await fn(); check(name + ' (should be denied)', false, 'was allowed'); } catch (e) { check(name + ' (denied)', /permission/i.test(e.code || e.message), e.code); } };

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => { const p = () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]; return `${p()}${p()}${p()}-${p()}${p()}${p()}`; };

async function makeUser(name) {
  const app = initializeApp(config, name);
  const auth = getAuth(app);
  const db = F.getFirestore(app);
  const { user } = await signInAnonymously(auth);
  const code = newCode();
  await runTransaction(db, async (tx) => {
    const me = await tx.get(doc(db, 'users', user.uid));
    if (me.exists()) return;
    const c = await tx.get(doc(db, 'codes', code));
    if (c.exists()) throw new Error('collision');
    tx.set(doc(db, 'codes', code), { uid: user.uid });
    tx.set(doc(db, 'users', user.uid), { nickname: name, code, partnerUid: null, createdAt: serverTimestamp() });
  });
  return { app, auth, db, uid: user.uid, code, user };
}

async function connect(u, code) {
  const db = u.db;
  return runTransaction(db, async (tx) => {
    const c = await tx.get(doc(db, 'codes', code));
    if (!c.exists()) return 'notfound';
    const otherUid = c.data().uid;
    if (otherUid === u.uid) return 'self';
    const other = await tx.get(doc(db, 'users', otherUid));
    const me = await tx.get(doc(db, 'users', u.uid));
    const op = other.data().partnerUid ?? null;
    if (op && op !== u.uid) return 'taken';
    const mp = me.data().partnerUid ?? null;
    if (mp && mp !== otherUid) return 'taken';
    tx.update(doc(db, 'users', u.uid), { partnerUid: otherUid });
    tx.update(doc(db, 'users', otherUid), { partnerUid: u.uid });
    return 'ok';
  });
}
const addQuest = (u, toUid, title) => addDoc(collection(u.db, 'quests'), {
  fromUid: u.uid, toUid, members: u.uid === toUid ? [u.uid] : [u.uid, toUid],
  title, objective: '테스트 목표 문장', highlights: [0], placeId: null, due: null, createdAt: Date.now(), completedAt: null,
});

const users = [];
const push = (u, uid = u.uid) => doc(u.db, 'users', uid, 'private', 'push');
try {
  const A = await makeUser('테스트A'); users.push(A);
  const B = await makeUser('테스트B'); users.push(B);
  const C = await makeUser('테스트C'); users.push(C);
  check('3 users', true);
  check('A connects with B', (await connect(A, B.code)) === 'ok');

  await setDoc(push(A), { token: 'ExponentPushToken[testA]', quest: true, complete: true, updatedAt: serverTimestamp() }, { merge: true });
  check('A saves own push prefs', true);
  await setDoc(push(B), { token: null, quest: true, complete: false, updatedAt: serverTimestamp() }, { merge: true });
  check('B saves prefs with no token', true);
  await setDoc(push(A), { quest: false, updatedAt: serverTimestamp() }, { merge: true });
  const a = (await getDoc(push(A))).data();
  check('settings-only save keeps token', a.token === 'ExponentPushToken[testA]' && a.quest === false && a.complete === true);
  const fromB = (await getDoc(push(B, A.uid))).data();
  check('partner B reads A prefs', fromB?.token === 'ExponentPushToken[testA]');
  await denied('C reads A prefs', () => getDoc(push(C, A.uid)));
  await denied('B writes A prefs', () => setDoc(push(B, A.uid), { token: 'ExponentPushToken[evil]' }, { merge: true }));
  await denied('A writes an extra field', () => setDoc(push(A), { evil: 1 }, { merge: true }));
  await denied('A writes non-bool quest', () => setDoc(push(A), { quest: 'yes' }, { merge: true }));
  await denied('A writes a huge token', () => setDoc(push(A), { token: 'x'.repeat(300) }, { merge: true }));
  await denied('C writes into another private doc', () => setDoc(doc(C.db, 'users', C.uid, 'private', 'other'), { a: 1 }));
  // after disconnect, B can no longer read
  await runTransaction(A.db, async (tx) => { tx.update(doc(A.db, 'users', A.uid), { partnerUid: null }); tx.update(doc(A.db, 'users', B.uid), { partnerUid: null }); });
  await denied('B reads A prefs after disconnect', () => getDoc(push(B, A.uid)));
} catch (e) {
  check('unexpected error', false, e.code || e.message);
} finally {
  for (const u of users) {
    await deleteDoc(push(u)).catch((e) => console.log('cleanup push', e.code));
    await deleteDoc(doc(u.db, 'users', u.uid)).catch((e) => console.log('cleanup user', e.code));
    await deleteDoc(doc(u.db, 'codes', u.code)).catch((e) => console.log('cleanup code', e.code));
    await deleteUser(u.user).catch((e) => console.log('cleanup auth', e.code));
  }
  console.log('cleanup done');
  const fails = results.filter((r) => r[0] === 'FAIL').length;
  console.log(`${results.length - fails} passed, ${fails} failed`);
  process.exit(0);
}
