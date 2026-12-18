// Two-user test against the real Firestore project, mirroring src/firebase/cloud.ts. Cleans up after itself.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(new URL('../package.json', import.meta.url));
const { initializeApp, deleteApp } = await import(pathToFileURL(require.resolve('firebase/app')).href);
const { getAuth, signInAnonymously, deleteUser } = await import(pathToFileURL(require.resolve('firebase/auth')).href);
const F = await import(pathToFileURL(require.resolve('firebase/firestore')).href);
const { doc, collection, addDoc, updateDoc, deleteDoc, getDoc, runTransaction, serverTimestamp, onSnapshot, query, where, getDocs } = F;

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
const addQuest = (u, toUid, title, extra = {}) => addDoc(collection(u.db, 'quests'), {
  ...extra,
  fromUid: u.uid, toUid, members: u.uid === toUid ? [u.uid] : [u.uid, toUid],
  title, objective: '테스트 목표 문장', highlights: [0], placeId: null, due: null, createdAt: Date.now(), completedAt: null,
});

const users = [];
const created = [];
try {
  const A = await makeUser('테스트A'); users.push(A);
  const B = await makeUser('테스트B'); users.push(B);
  const C = await makeUser('테스트C'); users.push(C);
  check('3 anonymous users + codes created', true, `${A.code} ${B.code} ${C.code}`);

  check('connect with unknown code -> notfound', (await connect(A, 'ZZZ-999')) === 'notfound');
  check('connect with own code -> self', (await connect(A, A.code)) === 'self');
  check('A connects with B code', (await connect(A, B.code)) === 'ok');
  check('both point at each other', (await getDoc(doc(A.db, 'users', A.uid))).data().partnerUid === B.uid && (await getDoc(doc(B.db, 'users', B.uid))).data().partnerUid === A.uid);
  check('C connects with A code -> taken', (await connect(C, A.code)) === 'taken');
  await denied('C sets own partner to A without A', () => updateDoc(doc(C.db, 'users', C.uid), { partnerUid: A.uid }));
  await denied('C overwrites A nickname', () => updateDoc(doc(C.db, 'users', A.uid), { nickname: 'hack' }));

  // B listens for arrivals
  const arrived = new Promise((res) => {
    let first = true;
    const stop = onSnapshot(query(collection(B.db, 'quests'), where('members', 'array-contains', B.uid)), (s) => {
      const added = s.docChanges().filter((c) => c.type === 'added').map((c) => c.doc);
      if (!first && added.length) { stop(); res(added[0]); }
      first = false;
    });
  });
  const q1 = await addQuest(A, B.uid, '아이스크림 원정'); created.push([A, q1]);
  const got = await Promise.race([arrived, new Promise((r) => setTimeout(() => r(null), 10000))]);
  check('B receives A quest in real time', got && got.id === q1.id);

  await denied('A completes quest sent to B', () => updateDoc(doc(A.db, 'quests', q1.id), { completedAt: Date.now() }));
  await denied('C reads A->B quest', () => getDoc(doc(C.db, 'quests', q1.id)));
  await denied('C sends quest to A (not partner)', () => addQuest(C, A.uid, 'spam'));
  await denied('A sends quest to C (not partner)', () => addQuest(A, C.uid, 'nope'));

  // A listens for completion
  const doneSeen = new Promise((res) => {
    const stop = onSnapshot(doc(A.db, 'quests', q1.id), (s) => { if (s.data()?.completedAt) { stop(); res(true); } });
  });
  await updateDoc(doc(B.db, 'quests', q1.id), { completedAt: Date.now() });
  check('B completes quest', true);
  check('A sees completion in real time', await Promise.race([doneSeen, new Promise((r) => setTimeout(() => r(false), 10000))]));
  await denied('B completes same quest twice', () => updateDoc(doc(B.db, 'quests', q1.id), { completedAt: Date.now() }));

  // 보낸 사람이 확인해야 끝나는 퀘스트 (completer: 'from')
  const q3 = await addQuest(A, B.uid, '확인 퀘스트', { completer: 'from', reportedAt: null }); created.push([A, q3]);
  check('A sends confirm-quest', true);
  await denied('B completes confirm-quest directly', () => updateDoc(doc(B.db, 'quests', q3.id), { completedAt: Date.now() }));
  await denied('A reports own sent quest', () => updateDoc(doc(A.db, 'quests', q3.id), { reportedAt: Date.now() }));
  await updateDoc(doc(B.db, 'quests', q3.id), { reportedAt: Date.now() });
  check('B reports done', true);
  await denied('B reports twice', () => updateDoc(doc(B.db, 'quests', q3.id), { reportedAt: Date.now() }));
  await updateDoc(doc(A.db, 'quests', q3.id), { completedAt: Date.now() });
  check('A confirms completion', true);
  await denied('A sends quest with bad completer', () => addQuest(A, B.uid, 'bad', { completer: 'anyone' }));
  await denied('A sends quest already reported', () => addQuest(A, B.uid, 'bad', { completer: 'from', reportedAt: 1 }));
  const q4 = await addQuest(A, B.uid, '보통 퀘스트'); created.push([A, q4]);
  await denied('B reports a normal quest', () => updateDoc(doc(B.db, 'quests', q4.id), { reportedAt: Date.now() }));

  // 이모티콘 (reactions): 지금 파트너에게만, 받은 쪽이 읽고 지워요
  const react = (u, toUid, extra = {}) => addDoc(collection(u.db, 'reactions'), { fromUid: u.uid, toUid, emoji: 'happy', createdAt: Date.now(), ...extra });
  const reactSeen = new Promise((res) => {
    const stop = onSnapshot(query(collection(B.db, 'reactions'), where('toUid', '==', B.uid)), (s) => {
      const added = s.docChanges().filter((c) => c.type === 'added');
      if (added.length) { stop(); res(added[0].doc); }
    }, () => res(null));
  });
  let r1 = null;
  try { r1 = await react(A, B.uid); created.push([A, r1]); check('A sends reaction to B', true); } catch (e) { check('A sends reaction to B', false, e.code); }
  const gotR = await Promise.race([reactSeen, new Promise((r) => setTimeout(() => r(null), 10000))]);
  check('B receives reaction in real time', !!gotR && !!r1 && gotR.id === r1.id);
  await denied('C sends reaction to A (not partner)', () => react(C, A.uid));
  await denied('A sends reaction to C (not partner)', () => react(A, C.uid));
  await denied('A sends reaction as B', () => react(A, B.uid, { fromUid: B.uid }));
  await denied('A sends reaction with extra field', () => react(A, B.uid, { note: 'x' }));
  if (r1) {
    await denied('C reads A->B reaction', () => getDoc(doc(C.db, 'reactions', r1.id)));
    await denied('C deletes A->B reaction', () => deleteDoc(doc(C.db, 'reactions', r1.id)));
    try { await deleteDoc(doc(B.db, 'reactions', r1.id)); check('B deletes shown reaction', true); } catch (e) { check('B deletes shown reaction', false, e.code); }
  }

  const q2 = await addQuest(A, A.uid, '헬스장 가기'); created.push([A, q2]);
  check('A writes self quest', true);
  const list = await getDocs(query(collection(A.db, 'quests'), where('members', 'array-contains', A.uid)));
  check('A query lists 4 quests', list.size === 4, String(list.size));

  // disconnect (B side), mirrors cloud.disconnect
  await runTransaction(B.db, async (tx) => {
    const other = await tx.get(doc(B.db, 'users', A.uid));
    tx.update(doc(B.db, 'users', B.uid), { partnerUid: null });
    if (other.data().partnerUid === B.uid) tx.update(doc(B.db, 'users', A.uid), { partnerUid: null });
  });
  check('disconnect clears both', (await getDoc(doc(A.db, 'users', A.uid))).data().partnerUid === null && (await getDoc(doc(B.db, 'users', B.uid))).data().partnerUid === null);
  await denied('A sends to B after disconnect', () => addQuest(A, B.uid, 'late'));
  check('C can now connect with A', (await connect(C, A.code)) === 'ok');
} catch (e) {
  check('unexpected error', false, e.code || e.message);
} finally {
  // cleanup: quests, then users/codes, then auth accounts
  for (const [u, ref] of created) await deleteDoc(ref).catch((e) => console.log('cleanup quest', e.code));
  for (const u of users) {
    await deleteDoc(doc(u.db, 'users', u.uid)).catch((e) => console.log('cleanup user', e.code));
    await deleteDoc(doc(u.db, 'codes', u.code)).catch((e) => console.log('cleanup code', e.code));
    await deleteUser(u.user).catch((e) => console.log('cleanup auth', e.code));
  }
  console.log('cleanup done');
  for (const u of users) await deleteApp(u.app);
  const fails = results.filter((r) => r[0] === 'FAIL').length;
  console.log(`\n${results.length - fails} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
}
