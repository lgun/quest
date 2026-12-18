import { initializeApp } from 'firebase/app';
import { deleteUser, onAuthStateChanged, signInAnonymously, User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  DocumentData,
  getDoc,
  getDocs,
  getFirestore,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';

import { Place, readPlace } from '../geo';
import { makeAuth } from './auth';
import { firebaseConfig } from './config';

/**
 * Firestore 구조
 *   users/{uid}    { nickname, code, partnerUid | null }
 *   codes/{code}   { uid }                       코드로 사람 찾기
 *   quests/{id}    { members[], fromUid, toUid, title, objective, highlights[],
 *                    place { name, lat, lng, address? } | null, due | null, createdAt, completedAt | null,
 *                    completer 'to' | 'from', reportedAt | null }   completer: 누가 완료시키는지, reportedAt: 받은 사람이 "다 했어요"라고 알린 때
 *   users/{uid}/private/push  { token | null, quest, complete }   알림 주소와 받을지 여부 (나와 파트너만 읽어요)
 *   reactions/{id} { fromUid, toUid, emoji, createdAt }   이모티콘. 받은 쪽이 화면에 띄운 뒤 지워요.
 * 접근 규칙은 저장소 맨 위 firestore.rules 에 있어요.
 */

const app = initializeApp(firebaseConfig);
export const auth = makeAuth(app);
export const db = getFirestore(app);

export type CloudUser = { uid: string; nickname: string; code: string; partnerUid: string | null };

export type CloudQuest = {
  id: string;
  members: string[];
  fromUid: string;
  toUid: string;
  title: string;
  objective: string;
  highlights: number[];
  place: Place | null;
  due: number | null;
  createdAt: number;
  completedAt: number | null;
  /** 완료시킬 사람: 받은 사람(to, 기본) 또는 보낸 사람(from) */
  completer: 'to' | 'from';
  /** 보낸 사람이 확인하는 퀘스트에서, 받은 사람이 "다 했어요"라고 알린 때 */
  reportedAt: number | null;
};

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => {
  const pick = () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return `${pick()}${pick()}${pick()}-${pick()}${pick()}${pick()}`;
};

/** 익명 로그인. 이미 로그인돼 있으면 그 계정을 써요. */
export const signIn = () =>
  new Promise<User>((resolve, reject) => {
    const stop = onAuthStateChanged(
      auth,
      (u) => {
        if (u) {
          stop();
          resolve(u);
        }
      },
      reject,
    );
    if (!auth.currentUser) signInAnonymously(auth).catch((e) => {
      stop();
      reject(e);
    });
  });

/** 처음 들어온 사람이면 users 문서와 고유 코드를 만들어요. */
export async function ensureUser(uid: string, nickname: string) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newCode();
    const made = await runTransaction(db, async (tx) => {
      const me = await tx.get(doc(db, 'users', uid));
      if (me.exists()) return true;
      const c = await tx.get(doc(db, 'codes', code));
      if (c.exists()) return false; // 코드가 겹치면 다시 뽑아요
      tx.set(doc(db, 'codes', code), { uid });
      tx.set(doc(db, 'users', uid), { nickname, code, partnerUid: null, createdAt: serverTimestamp() });
      return true;
    });
    if (made) return;
  }
  throw new Error('code-collision');
}

const toUser = (uid: string, d: DocumentData): CloudUser => ({
  uid,
  nickname: String(d.nickname ?? ''),
  code: String(d.code ?? ''),
  partnerUid: (d.partnerUid as string | null) ?? null,
});

export const watchUser = (uid: string, cb: (u: CloudUser | null) => void, onError?: (e: Error) => void): Unsubscribe =>
  onSnapshot(doc(db, 'users', uid), (s) => cb(s.exists() ? toUser(uid, s.data()) : null), onError);

export type QuestChange = { type: 'added' | 'modified' | 'removed'; quest: CloudQuest };

export const watchQuests = (
  uid: string,
  cb: (all: CloudQuest[], changes: QuestChange[], first: boolean) => void,
  onError?: (e: Error) => void,
): Unsubscribe => {
  let first = true;
  return onSnapshot(
    query(collection(db, 'quests'), where('members', 'array-contains', uid)),
    (s) => {
      const read = (id: string, d: DocumentData): CloudQuest => ({
        id,
        members: d.members ?? [],
        fromUid: d.fromUid,
        toUid: d.toUid,
        title: d.title ?? '',
        objective: d.objective ?? '',
        highlights: d.highlights ?? [],
        place: readPlace(d.place),
        due: d.due ?? null,
        createdAt: d.createdAt ?? 0,
        completedAt: d.completedAt ?? null,
        completer: d.completer === 'from' ? 'from' : 'to',
        reportedAt: d.reportedAt ?? null,
      });
      const all = s.docs.map((x) => read(x.id, x.data()));
      const changes = s.docChanges().map((c) => ({ type: c.type, quest: read(c.doc.id, c.doc.data()) }));
      cb(all, changes, first);
      first = false;
    },
    onError,
  );
};

export async function addQuest(q: Omit<CloudQuest, 'id' | 'members' | 'completedAt' | 'reportedAt'>) {
  const members = q.fromUid === q.toUid ? [q.fromUid] : [q.fromUid, q.toUid];
  const ref = await addDoc(collection(db, 'quests'), { ...q, members, completedAt: null, reportedAt: null });
  return ref.id;
}

export const completeQuest = (id: string, at: number) => updateDoc(doc(db, 'quests', id), { completedAt: at });

/** 받은 사람이 "다 했어요"라고 알려요. 완료는 보낸 사람이 확인해야 돼요. */
export const reportQuest = (id: string, at: number) => updateDoc(doc(db, 'quests', id), { reportedAt: at });

export const setNickname = (uid: string, nickname: string) => updateDoc(doc(db, 'users', uid), { nickname });

export type ConnectResult = 'ok' | 'invalid' | 'self' | 'notfound' | 'taken';

/**
 * 상대 코드로 서로를 파트너로 묶어요. 상대가 이미 다른 사람과 연결돼 있으면 막아요.
 * 연결에 성공하면 상대 정보도 함께 돌려줘요. 화면이 서버 알림을 기다리지 않고 바로 바뀌게요.
 */
export async function connect(myUid: string, code: string): Promise<{ result: ConnectResult; partner?: CloudUser }> {
  let partner: CloudUser | undefined;
  const result = await runTransaction(db, async (tx): Promise<ConnectResult> => {
    const c = await tx.get(doc(db, 'codes', code));
    if (!c.exists()) return 'notfound';
    const otherUid = c.data().uid as string;
    if (otherUid === myUid) return 'self';
    const other = await tx.get(doc(db, 'users', otherUid));
    const me = await tx.get(doc(db, 'users', myUid));
    if (!other.exists() || !me.exists()) return 'notfound';
    const otherPartner = other.data().partnerUid ?? null;
    if (otherPartner && otherPartner !== myUid) return 'taken';
    const myPartner = me.data().partnerUid ?? null;
    if (myPartner && myPartner !== otherUid) return 'taken';
    tx.update(doc(db, 'users', myUid), { partnerUid: otherUid });
    tx.update(doc(db, 'users', otherUid), { partnerUid: myUid });
    partner = { ...toUser(otherUid, other.data()), partnerUid: myUid };
    return 'ok';
  });
  return { result, partner: result === 'ok' ? partner : undefined };
}

/** 둘 다의 연결을 풀어요. 지난 퀘스트는 남지만 목록에서는 숨겨져요. */
export async function disconnect(myUid: string, partnerUid: string) {
  await runTransaction(db, async (tx) => {
    const other = await tx.get(doc(db, 'users', partnerUid));
    tx.update(doc(db, 'users', myUid), { partnerUid: null });
    if (other.exists() && other.data().partnerUid === myUid) tx.update(doc(db, 'users', partnerUid), { partnerUid: null });
  });
}

// ── 이모티콘 ──────────────────────────────────────────────
export type CloudReaction = { id: string; fromUid: string; toUid: string; emoji: string; createdAt: number };

export const addReaction = (r: Omit<CloudReaction, 'id'>) => addDoc(collection(db, 'reactions'), r);

/** 나에게 온 이모티콘. 앱을 닫아 둔 동안 쌓인 것도 켜면 한꺼번에 와요 (보낸 순서대로). */
export const watchReactions = (uid: string, cb: (added: CloudReaction[]) => void, onError?: (e: Error) => void): Unsubscribe =>
  onSnapshot(
    query(collection(db, 'reactions'), where('toUid', '==', uid)),
    (s) => {
      const added = s
        .docChanges()
        .filter((c) => c.type === 'added')
        .map((c): CloudReaction => {
          const d = c.doc.data();
          return { id: c.doc.id, fromUid: d.fromUid, toUid: d.toUid, emoji: String(d.emoji ?? ''), createdAt: d.createdAt ?? 0 };
        })
        .sort((a, b) => a.createdAt - b.createdAt);
      if (added.length) cb(added);
    },
    onError,
  );

/** 화면에 띄운 이모티콘은 지워요. */
export const removeReaction = (id: string) => deleteDoc(doc(db, 'reactions', id));

// ── 푸시 알림 ──────────────────────────────────────────────
export type PushPrefs = { token: string | null; quest: boolean; complete: boolean };
const pushRef = (uid: string) => doc(db, 'users', uid, 'private', 'push');

/** 내 알림 주소와 설정을 저장해요. token 을 빼면 설정만 바꿔요. */
export const savePushPrefs = (uid: string, prefs: Partial<PushPrefs>) =>
  setDoc(pushRef(uid), { ...prefs, updatedAt: serverTimestamp() }, { merge: true });

/** 파트너의 알림 주소와 설정을 읽어요. 규칙상 나와 내 파트너만 읽을 수 있어요. */
export async function getPushPrefs(uid: string): Promise<PushPrefs | null> {
  const s = await getDoc(pushRef(uid));
  if (!s.exists()) return null;
  const d = s.data();
  return { token: typeof d.token === 'string' ? d.token : null, quest: d.quest !== false, complete: d.complete !== false };
}

/** 내 계정과 내가 보낸 퀘스트를 모두 지워요 (시험용, 나중에 "계정 지우기"에도 써요). */
export async function deleteAccount() {
  const user = auth.currentUser;
  if (!user) return;
  const uid = user.uid;
  const me = (await getDoc(doc(db, 'users', uid))).data();
  if (me?.partnerUid) await disconnect(uid, me.partnerUid);
  const mine = await getDocs(query(collection(db, 'quests'), where('members', 'array-contains', uid)));
  await Promise.all(mine.docs.filter((d) => d.data().fromUid === uid).map((d) => deleteDoc(d.ref)));
  for (const side of ['toUid', 'fromUid']) {
    const left = await getDocs(query(collection(db, 'reactions'), where(side, '==', uid)));
    await Promise.all(left.docs.map((d) => deleteDoc(d.ref)));
  }
  if (me?.code) await deleteDoc(doc(db, 'codes', me.code));
  await deleteDoc(pushRef(uid));
  await deleteDoc(doc(db, 'users', uid));
  await deleteUser(user);
}

// 시험 빌드(EXPO_PUBLIC_QA=1)에서만 브라우저 콘솔에 노출해요.
if (process.env.EXPO_PUBLIC_QA === '1') (globalThis as { __questQA?: unknown }).__questQA = { deleteAccount };
