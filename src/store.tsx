import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';

import { cloudEnabled } from './firebase/config';
import type { Here, Place } from './geo';
import { LocationStatus, useHere } from './location';
import { registerForPush, setForegroundHandler } from './push/register';
import { sendPush } from './push/send';

/**
 * 앱 상태와 액션. 화면은 이 파일의 useQuests() 만 써요.
 * - 서버 모드: Firebase 익명 로그인 + Firestore 로 둘이 실시간으로 주고받아요.
 * - 체험 모드: Firebase 설정이 없으면 이 기기 안에만 저장하고 가짜 데이터로 시작해요.
 */

export type Who = 'me' | 'partner';

export type Quest = {
  id: string;
  title: string;
  /** 목표 문장. 단어(띄어쓰기 단위)로 나눠 highlights 의 단어만 노란색 */
  objective: string;
  highlights: number[];
  place?: Place;
  due?: number;
  from: Who;
  to: Who;
  createdAt: number;
  completedAt?: number;
};

export type Person = { nickname: string; code: string };

export type Settings = { push: boolean; completeNotify: boolean; sound: boolean };

/** by: 'partner' 면 상대가 내 퀘스트를 끝낸 것 */
export type QuestEvent = { key: number; kind: 'arrive' | 'complete'; questId: string; by?: Who };

export type State = {
  loaded: boolean;
  mode: 'local' | 'cloud';
  cloudError?: string;
  me: Person;
  partner: Person | null;
  settings: Settings;
  quests: Quest[];
  events: QuestEvent[];
};

/** 체험 모드용 장소 (역삼역 근처) */
const DEMO = {
  store: { name: '역삼 편의점', lat: 37.5013, lng: 127.0389 },
  laundry: { name: '동네 세탁소', lat: 37.5031, lng: 127.0342 },
  gym: { name: '헬스장', lat: 37.4986, lng: 127.0398 },
  post: { name: '역삼동 우체국', lat: 37.4997, lng: 127.0331 },
  bakery: { name: '모퉁이 빵집', lat: 37.5038, lng: 127.0371 },
  mart: { name: '큰길 마트', lat: 37.4977, lng: 127.0362 },
} satisfies Record<string, Place>;

export const words = (s: string) => s.split(/\s+/).filter(Boolean);

const uid = () => Math.random().toString(36).slice(2, 10);

const makeCode = () => {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const pick = () => a[Math.floor(Math.random() * a.length)];
  return `${pick()}${pick()}${pick()}-${pick()}${pick()}${pick()}`;
};

const today = (h: number, m = 0) => {
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.getTime();
};

const seed = (): State => {
  const now = Date.now();
  return {
    loaded: true,
    mode: 'local',
    me: { nickname: '건희', code: makeCode() },
    partner: { nickname: '민지', code: 'M1N-J1X' },
    settings: { push: true, completeNotify: true, sound: false },
    events: [],
    quests: [
      {
        id: uid(),
        title: '아이스크림 원정',
        objective: '편의점에 가서 초코 아이스크림 사오기',
        highlights: [2, 3],
        place: DEMO.store,
        due: today(21),
        from: 'partner',
        to: 'me',
        createdAt: now - 1000 * 60 * 12,
      },
      {
        id: uid(),
        title: '빨래 개기',
        objective: '건조대의 수건을 전부 개서 넣기',
        highlights: [1],
        from: 'partner',
        to: 'me',
        createdAt: now - 1000 * 60 * 90,
        completedAt: now - 1000 * 60 * 40,
      },
      {
        id: uid(),
        title: '헬스장 가기',
        objective: '헬스장에서 하체 운동 40분',
        highlights: [1, 3],
        place: DEMO.gym,
        from: 'me',
        to: 'me',
        createdAt: now - 1000 * 60 * 200,
      },
      {
        id: uid(),
        title: '택배 보내기',
        objective: '우체국에서 엄마께 상자 부치기',
        highlights: [2],
        place: DEMO.post,
        from: 'me',
        to: 'partner',
        createdAt: now - 1000 * 60 * 300,
      },
    ],
  };
};

/** 체험용: 상대가 보낸 것처럼 들어오는 퀘스트 */
const DEMO_INCOMING: Omit<Quest, 'id' | 'from' | 'to' | 'createdAt'>[] = [
  { title: '빵 공수 작전', objective: '모퉁이 빵집에서 소금빵 두 개 사오기', highlights: [2, 3, 4], place: DEMO.bakery },
  { title: '세탁물 회수', objective: '세탁소에서 겨울 코트 찾아오기', highlights: [1, 2], place: DEMO.laundry },
  { title: '장보기 원정', objective: '마트에서 우유랑 계란 사오기', highlights: [1, 2], place: DEMO.mart },
  { title: '설거지 처리', objective: '저녁 먹고 설거지 끝내기', highlights: [2] },
];

type Action =
  | { type: 'load'; state: State }
  | { type: 'add'; quest: Quest; event?: QuestEvent }
  | { type: 'complete'; id: string; at: number; event: QuestEvent }
  | { type: 'event'; event: QuestEvent }
  | { type: 'shiftEvent' }
  | { type: 'nickname'; value: string }
  | { type: 'partner'; value: Person | null }
  | { type: 'settings'; value: Partial<Settings> }
  | { type: 'cloudMe'; me: Person }
  | { type: 'cloudQuests'; quests: Quest[] }
  | { type: 'cloudError'; message: string };

const reducer = (s: State, a: Action): State => {
  switch (a.type) {
    case 'load':
      return a.state;
    case 'add':
      return { ...s, quests: [a.quest, ...s.quests], events: a.event ? [...s.events, a.event] : s.events };
    case 'complete':
      return {
        ...s,
        quests: s.quests.map((q) => (q.id === a.id ? { ...q, completedAt: a.at } : q)),
        events: [...s.events, a.event],
      };
    case 'event':
      return { ...s, events: [...s.events, a.event] };
    case 'shiftEvent':
      return { ...s, events: s.events.slice(1) };
    case 'nickname':
      return { ...s, me: { ...s.me, nickname: a.value } };
    case 'partner':
      return { ...s, partner: a.value };
    case 'settings':
      return { ...s, settings: { ...s.settings, ...a.value } };
    case 'cloudMe':
      return { ...s, me: a.me, loaded: true, cloudError: undefined };
    case 'cloudQuests':
      return { ...s, quests: a.quests };
    case 'cloudError':
      return { ...s, loaded: true, cloudError: a.message };
  }
};

const LOCAL_KEY = 'quest-state-v1';
const SETTINGS_KEY = 'quest-settings-v1';

export type ConnectResult = 'ok' | 'invalid' | 'self' | 'notfound' | 'taken' | 'error';

type Api = {
  state: State;
  /** 지금 내 위치 (허용하지 않았으면 null) */
  here: Here | null;
  locationStatus: LocationStatus;
  /** 위치 허용을 다시 물어요 */
  retryLocation: () => void;
  createQuest: (q: Pick<Quest, 'title' | 'objective' | 'highlights' | 'place' | 'due' | 'to'>) => void;
  completeQuest: (id: string) => void;
  receiveDemoQuest: () => void;
  dismissEvent: () => void;
  setNickname: (v: string) => void;
  connectPartner: (code: string) => Promise<ConnectResult>;
  disconnectPartner: () => void;
  updateSettings: (v: Partial<Settings>) => void;
};

const Ctx = createContext<Api | null>(null);

let eventKey = 1;
const ev = (kind: QuestEvent['kind'], questId: string, by?: Who): QuestEvent => ({ key: eventKey++, kind, questId, by });

const normalizeCode = (raw: string) => {
  const code = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return code.length === 6 ? `${code.slice(0, 3)}-${code.slice(3)}` : null;
};

const blank: State = {
  loaded: false,
  mode: cloudEnabled ? 'cloud' : 'local',
  me: { nickname: '', code: '' },
  partner: null,
  settings: { push: true, completeNotify: true, sound: false },
  quests: [],
  events: [],
};

// 서버 설정이 있을 때만 Firebase 를 불러와요 (없으면 체험 모드).
const cloud: typeof import('./firebase/cloud') | null = cloudEnabled ? require('./firebase/cloud') : null;

export function QuestProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, blank);
  const uidRef = useRef<string | null>(null);
  const partnerUidRef = useRef<string | null>(null);
  const nickRef = useRef('');
  nickRef.current = state.me.nickname;
  const [pushToken, setPushToken] = useState<string | null | undefined>(undefined);
  const [signedInUid, setSignedInUid] = useState<string | null>(null);
  const { here, status: locationStatus, retry: retryLocation } = useHere();

  // ── 체험 모드: 이 기기 안에만 저장 ─────────────────────────────
  useEffect(() => {
    if (cloud) return;
    AsyncStorage.getItem(LOCAL_KEY)
      .then((raw) => {
        const saved = raw ? (JSON.parse(raw) as State) : null;
        dispatch({ type: 'load', state: saved ? { ...saved, mode: 'local', loaded: true, events: [] } : seed() });
      })
      .catch(() => dispatch({ type: 'load', state: seed() }));
  }, []);

  useEffect(() => {
    if (!state.loaded) return;
    if (state.mode === 'local') {
      const { events, loaded, ...rest } = state;
      AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(rest)).catch(() => {});
    } else {
      AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings)).catch(() => {});
    }
  }, [state]);

  // ── 서버 모드: 익명 로그인 → 내 문서 → 파트너 문서 → 퀘스트 ─────────
  const [cloudMe, setCloudMe] = useState<import('./firebase/cloud').CloudUser | null>(null);
  const [cloudPartner, setCloudPartner] = useState<import('./firebase/cloud').CloudUser | null>(null);
  const [rawQuests, setRawQuests] = useState<import('./firebase/cloud').CloudQuest[]>([]);

  useEffect(() => {
    if (!cloud) return;
    let stopMe: (() => void) | undefined;
    let stopQuests: (() => void) | undefined;
    let alive = true;
    const fail = (e: unknown) => {
      console.warn('[quest] cloud', e);
      dispatch({ type: 'cloudError', message: e instanceof Error ? e.message : String(e) });
    };
    AsyncStorage.getItem(SETTINGS_KEY)
      .then((raw) => raw && dispatch({ type: 'settings', value: JSON.parse(raw) }))
      .catch(() => {});
    (async () => {
      const user = await cloud.signIn();
      if (!alive) return;
      uidRef.current = user.uid;
      await cloud.ensureUser(user.uid, '플레이어');
      if (!alive) return;
      setSignedInUid(user.uid);
      setForegroundHandler();
      registerForPush()
        .then((t) => alive && setPushToken(t))
        .catch((e) => {
          console.warn('[quest] push', e);
          if (alive) setPushToken(null);
        });
      stopMe = cloud.watchUser(user.uid, (u) => u && setCloudMe(u), fail);
      const done = new Set<string>();
      stopQuests = cloud.watchQuests(
        user.uid,
        (all, changes, first) => {
          setRawQuests(all);
          for (const c of changes) {
            const q = c.quest;
            const wasDone = done.has(q.id);
            if (q.completedAt) done.add(q.id);
            if (first) continue;
            const fromPartner = q.fromUid !== user.uid && q.toUid === user.uid;
            if (c.type === 'added' && fromPartner && !q.completedAt) dispatch({ type: 'event', event: ev('arrive', q.id) });
            const partnerDid = q.fromUid === user.uid && q.toUid !== user.uid;
            if (c.type === 'modified' && partnerDid && q.completedAt && !wasDone)
              dispatch({ type: 'event', event: ev('complete', q.id, 'partner') });
          }
        },
        fail,
      );
    })().catch(fail);
    return () => {
      alive = false;
      stopMe?.();
      stopQuests?.();
    };
  }, []);

  const rawQuestsRef = useRef(rawQuests);
  rawQuestsRef.current = rawQuests;

  // 내 알림 주소와 알림 설정을 서버에 올려 둬요. 상대가 알림을 보낼 때 이걸 보고 보내요.
  const { push: pushOn, completeNotify } = state.settings;
  useEffect(() => {
    if (!cloud || !signedInUid || pushToken === undefined) return;
    cloud
      .savePushPrefs(signedInUid, { token: pushToken, quest: pushOn, complete: pushOn && completeNotify })
      .catch((e) => console.warn('[quest] push prefs', e));
  }, [signedInUid, pushToken, pushOn, completeNotify]);

  /** 파트너가 알림을 켜 두었으면 휴대폰으로 알려요. 실패해도 퀘스트는 이미 서버에 있어요. */
  const notifyPartner = useCallback(async (kind: 'quest' | 'complete', title: string, body: string, questId: string) => {
    const other = partnerUidRef.current;
    if (!cloud || !other) return;
    try {
      const prefs = await cloud.getPushPrefs(other);
      if (!prefs?.token || !prefs[kind]) return;
      await sendPush(prefs.token, { title, body, data: { questId, kind } });
    } catch (e) {
      console.warn('[quest] notify', e);
    }
  }, []);

  // 파트너가 바뀌면 파트너 문서를 따라가요.
  const partnerUid = cloudMe?.partnerUid ?? null;
  useEffect(() => {
    partnerUidRef.current = partnerUid;
    if (!cloud || !partnerUid) {
      setCloudPartner(null);
      return;
    }
    return cloud.watchUser(partnerUid, setCloudPartner, (e) => console.warn('[quest] partner', e));
  }, [partnerUid]);

  useEffect(() => {
    if (!cloudMe) return;
    dispatch({ type: 'cloudMe', me: { nickname: cloudMe.nickname, code: cloudMe.code } });
  }, [cloudMe]);

  useEffect(() => {
    if (!cloud) return;
    dispatch({
      type: 'partner',
      value: partnerUid && cloudPartner ? { nickname: cloudPartner.nickname, code: cloudPartner.code } : null,
    });
  }, [partnerUid, cloudPartner]);

  useEffect(() => {
    const me = uidRef.current;
    if (!cloud || !me) return;
    const who = (uid: string): Who => (uid === me ? 'me' : 'partner');
    // 나에게 쓴 것 + 지금 파트너와 주고받은 것만 보여요.
    const visible = rawQuests.filter((q) =>
      q.fromUid === me && q.toUid === me ? true : !!partnerUid && q.members.includes(partnerUid),
    );
    dispatch({
      type: 'cloudQuests',
      quests: visible.map((q) => ({
        id: q.id,
        title: q.title,
        objective: q.objective,
        highlights: q.highlights,
        place: q.place ?? undefined,
        due: q.due ?? undefined,
        from: who(q.fromUid),
        to: who(q.toUid),
        createdAt: q.createdAt,
        completedAt: q.completedAt ?? undefined,
      })),
    });
  }, [rawQuests, partnerUid]);

  // ── 액션 ─────────────────────────────────────────────────
  const createQuest = useCallback<Api['createQuest']>((q) => {
    const me = uidRef.current;
    if (cloud && me) {
      const toUid = q.to === 'me' ? me : partnerUidRef.current;
      if (!toUid) return;
      cloud
        .addQuest({
          fromUid: me,
          toUid,
          title: q.title,
          objective: q.objective,
          highlights: q.highlights,
          place: q.place ? { name: q.place.name, lat: q.place.lat, lng: q.place.lng, ...(q.place.address ? { address: q.place.address } : {}) } : null,
          due: q.due ?? null,
          createdAt: Date.now(),
        })
        .then((id) => {
          if (q.to === 'me') dispatch({ type: 'event', event: ev('arrive', id) });
          else notifyPartner('quest', `새 퀘스트 · ${q.title}`, `${josa(nickRef.current || '상대', '이', '가')} 보냈어요. ${q.objective}`, id);
        })
        .catch((e) => dispatch({ type: 'cloudError', message: String(e) }));
      return;
    }
    const quest: Quest = { ...q, id: uid(), from: 'me', createdAt: Date.now() };
    // 나에게 쓴 퀘스트는 바로 "새 퀘스트" 장면으로 맞이해요. 상대에게 보낸 건 상대 폰에서 떠요.
    dispatch({ type: 'add', quest, event: q.to === 'me' ? ev('arrive', quest.id) : undefined });
  }, [notifyPartner]);

  const completeQuest = useCallback((id: string) => {
    const at = Date.now();
    if (cloud) {
      const q = rawQuestsRef.current.find((x) => x.id === id);
      cloud
        .completeQuest(id, at)
        .then(() => {
          // 파트너가 보낸 퀘스트를 끝냈으면 보낸 사람에게 알려요.
          if (q && q.fromUid !== uidRef.current)
            notifyPartner('complete', '퀘스트 완료', `${josa(nickRef.current || '상대', '이', '가')} ${josa(q.title, '을', '를')} 끝냈어요.`, id);
        })
        .catch((e) => dispatch({ type: 'cloudError', message: String(e) }));
    }
    dispatch({ type: 'complete', id, at, event: ev('complete', id) });
  }, [notifyPartner]);

  const receiveDemoQuest = useCallback(() => {
    if (cloud) return;
    const d = DEMO_INCOMING[Math.floor(Math.random() * DEMO_INCOMING.length)];
    const quest: Quest = { ...d, id: uid(), from: 'partner', to: 'me', createdAt: Date.now() };
    dispatch({ type: 'add', quest, event: ev('arrive', quest.id) });
  }, []);

  const dismissEvent = useCallback(() => dispatch({ type: 'shiftEvent' }), []);
  const updateSettings = useCallback((value: Partial<Settings>) => dispatch({ type: 'settings', value }), []);

  const setNickname = useCallback((value: string) => {
    const me = uidRef.current;
    if (cloud && me) cloud.setNickname(me, value).catch((e) => dispatch({ type: 'cloudError', message: String(e) }));
    dispatch({ type: 'nickname', value });
  }, []);

  const disconnectPartner = useCallback(() => {
    const me = uidRef.current;
    const other = partnerUidRef.current;
    if (cloud && me && other) {
      cloud.disconnect(me, other).catch((e) => dispatch({ type: 'cloudError', message: String(e) }));
      return;
    }
    dispatch({ type: 'partner', value: null });
  }, []);

  const connectPartner = useCallback<Api['connectPartner']>(
    async (raw) => {
      const code = normalizeCode(raw);
      if (!code) return 'invalid';
      if (code === state.me.code) return 'self';
      const me = uidRef.current;
      if (cloud && me) {
        try {
          const { result, partner } = await cloud.connect(me, code);
          if (partner) {
            setCloudMe((prev) => (prev ? { ...prev, partnerUid: partner.uid } : prev));
            setCloudPartner(partner);
          }
          return result;
        } catch (e) {
          console.warn('[quest] connect', e);
          return 'error';
        }
      }
      // 체험 모드: 체험용 상대로 연결해요.
      dispatch({ type: 'partner', value: { nickname: '민지', code } });
      return 'ok';
    },
    [state.me.code],
  );

  const api = useMemo<Api>(
    () => ({
      state,
      here,
      locationStatus,
      retryLocation,
      createQuest,
      completeQuest,
      receiveDemoQuest,
      dismissEvent,
      setNickname,
      connectPartner,
      disconnectPartner,
      updateSettings,
    }),
    [state, here, locationStatus, retryLocation, createQuest, completeQuest, receiveDemoQuest, dismissEvent, setNickname, connectPartner, disconnectPartner, updateSettings],
  );

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export const useQuests = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error('useQuests must be used inside QuestProvider');
  return v;
};

/** 보낸 사람 / 받는 사람 이름 */
export const nameOf = (s: State, who: Who) => (who === 'me' ? s.me.nickname || '나' : s.partner?.nickname ?? '상대');

/** 받침에 맞는 조사: josa('민지', '이', '가') → '민지가' */
export const josa = (word: string, withFinal: string, withoutFinal: string) => {
  const c = word.charCodeAt(word.length - 1);
  const hasFinal = c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0;
  return word + (hasFinal ? withFinal : withoutFinal);
};

/** 오늘 21:00까지 · 내일 12:00까지 */
export const dueLabel = (due?: number) => {
  if (!due) return null;
  const d = new Date(due);
  const now = new Date();
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const sameDay = d.toDateString() === now.toDateString();
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const after = new Date(now);
  after.setDate(now.getDate() + 2);
  const on = (x: Date) => d.toDateString() === x.toDateString();
  const day = sameDay ? '오늘' : on(tomorrow) ? '내일' : on(after) ? '모레' : `${d.getMonth() + 1}/${d.getDate()}`;
  return `${day} ${hm}까지`;
};

export const elapsedLabel = (q: Quest) => {
  if (!q.completedAt) return null;
  const min = Math.max(1, Math.round((q.completedAt - q.createdAt) / 60000));
  return min < 60 ? `소요 ${min}분` : `소요 ${Math.floor(min / 60)}시간 ${min % 60}분`;
};
