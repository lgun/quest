import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';

/**
 * 1단계 데이터 층: 기기 안에만 저장해요.
 * 2단계에서 Firebase(익명 로그인 + Firestore)로 바꿀 때 이 파일의 액션 이름은 그대로 두고
 * 안쪽만 서버 호출로 바꾸면 화면 코드는 손대지 않아도 돼요.
 */

export type Who = 'me' | 'partner';

export type Place = {
  id: string;
  name: string;
  /** 시안 지도 위 위치 (0~1) */
  x: number;
  y: number;
};

export type Quest = {
  id: string;
  title: string;
  /** 목표 문장. 단어(띄어쓰기 단위)로 나눠 highlights 의 단어만 노란색 */
  objective: string;
  highlights: number[];
  placeId?: string;
  due?: number;
  from: Who;
  to: Who;
  createdAt: number;
  completedAt?: number;
};

export type Person = { nickname: string; code: string };

export type Settings = { push: boolean; completeNotify: boolean; sound: boolean };

export type QuestEvent = { key: number; kind: 'arrive' | 'complete'; questId: string };

export type State = {
  loaded: boolean;
  me: Person;
  partner: Person | null;
  settings: Settings;
  quests: Quest[];
  events: QuestEvent[];
};

export const PLACES: Place[] = [
  { id: 'store', name: '역삼 편의점', x: 0.7, y: 0.36 },
  { id: 'laundry', name: '동네 세탁소', x: 0.24, y: 0.22 },
  { id: 'gym', name: '헬스장', x: 0.82, y: 0.7 },
  { id: 'post', name: '우체국', x: 0.18, y: 0.58 },
  { id: 'bakery', name: '모퉁이 빵집', x: 0.5, y: 0.14 },
  { id: 'mart', name: '큰길 마트', x: 0.56, y: 0.83 },
];

/** 시안 지도 위 나·상대 위치 */
export const ME_POS = { x: 0.38, y: 0.64 };
export const PARTNER_POS = { x: 0.16, y: 0.46 };
/** 시안 지도 한 변 ≈ 900m 로 계산 */
const MAP_METERS = 900;

export const placeById = (id?: string) => PLACES.find((p) => p.id === id);

export const distanceFromMe = (place: Place) => {
  const dx = place.x - ME_POS.x;
  const dy = place.y - ME_POS.y;
  return Math.round((Math.sqrt(dx * dx + dy * dy) * MAP_METERS) / 10) * 10;
};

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
        placeId: 'store',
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
        placeId: 'gym',
        from: 'me',
        to: 'me',
        createdAt: now - 1000 * 60 * 200,
      },
      {
        id: uid(),
        title: '택배 보내기',
        objective: '우체국에서 엄마께 상자 부치기',
        highlights: [2],
        placeId: 'post',
        from: 'me',
        to: 'partner',
        createdAt: now - 1000 * 60 * 300,
      },
    ],
  };
};

/** 체험용: 상대가 보낸 것처럼 들어오는 퀘스트 */
const DEMO_INCOMING: Omit<Quest, 'id' | 'from' | 'to' | 'createdAt'>[] = [
  { title: '빵 공수 작전', objective: '모퉁이 빵집에서 소금빵 두 개 사오기', highlights: [2, 3, 4], placeId: 'bakery' },
  { title: '세탁물 회수', objective: '세탁소에서 겨울 코트 찾아오기', highlights: [1, 2], placeId: 'laundry' },
  { title: '장보기 원정', objective: '마트에서 우유랑 계란 사오기', highlights: [1, 2], placeId: 'mart' },
  { title: '설거지 처리', objective: '저녁 먹고 설거지 끝내기', highlights: [2] },
];

type Action =
  | { type: 'load'; state: State }
  | { type: 'add'; quest: Quest; event?: QuestEvent }
  | { type: 'complete'; id: string; at: number; event: QuestEvent }
  | { type: 'shiftEvent' }
  | { type: 'nickname'; value: string }
  | { type: 'partner'; value: Person | null }
  | { type: 'settings'; value: Partial<Settings> };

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
    case 'shiftEvent':
      return { ...s, events: s.events.slice(1) };
    case 'nickname':
      return { ...s, me: { ...s.me, nickname: a.value } };
    case 'partner':
      return { ...s, partner: a.value };
    case 'settings':
      return { ...s, settings: { ...s.settings, ...a.value } };
  }
};

const KEY = 'quest-state-v1';

type Api = {
  state: State;
  createQuest: (q: Pick<Quest, 'title' | 'objective' | 'highlights' | 'placeId' | 'due' | 'to'>) => void;
  completeQuest: (id: string) => void;
  receiveDemoQuest: () => void;
  dismissEvent: () => void;
  setNickname: (v: string) => void;
  connectPartner: (code: string) => 'ok' | 'invalid' | 'self';
  disconnectPartner: () => void;
  updateSettings: (v: Partial<Settings>) => void;
};

const Ctx = createContext<Api | null>(null);

let eventKey = 1;

export function QuestProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, {
    loaded: false,
    me: { nickname: '', code: '' },
    partner: null,
    settings: { push: true, completeNotify: true, sound: false },
    quests: [],
    events: [],
  });

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        const saved = raw ? (JSON.parse(raw) as State) : null;
        dispatch({ type: 'load', state: saved ? { ...saved, loaded: true, events: [] } : seed() });
      })
      .catch(() => dispatch({ type: 'load', state: seed() }));
  }, []);

  useEffect(() => {
    if (!state.loaded) return;
    const { events, loaded, ...rest } = state;
    AsyncStorage.setItem(KEY, JSON.stringify(rest)).catch(() => {});
  }, [state]);

  const createQuest = useCallback<Api['createQuest']>((q) => {
    const quest: Quest = { ...q, id: uid(), from: 'me', createdAt: Date.now() };
    // 나에게 쓴 퀘스트는 바로 "새 퀘스트" 장면으로 맞이해요. 상대에게 보낸 건 상대 폰에서 떠요.
    const event: QuestEvent | undefined = q.to === 'me' ? { key: eventKey++, kind: 'arrive', questId: quest.id } : undefined;
    dispatch({ type: 'add', quest, event });
  }, []);

  const completeQuest = useCallback((id: string) => {
    dispatch({ type: 'complete', id, at: Date.now(), event: { key: eventKey++, kind: 'complete', questId: id } });
  }, []);

  const receiveDemoQuest = useCallback(() => {
    const d = DEMO_INCOMING[Math.floor(Math.random() * DEMO_INCOMING.length)];
    const quest: Quest = { ...d, id: uid(), from: 'partner', to: 'me', createdAt: Date.now() };
    dispatch({ type: 'add', quest, event: { key: eventKey++, kind: 'arrive', questId: quest.id } });
  }, []);

  const dismissEvent = useCallback(() => dispatch({ type: 'shiftEvent' }), []);
  const setNickname = useCallback((value: string) => dispatch({ type: 'nickname', value }), []);
  const updateSettings = useCallback((value: Partial<Settings>) => dispatch({ type: 'settings', value }), []);
  const disconnectPartner = useCallback(() => dispatch({ type: 'partner', value: null }), []);

  const connectPartner = useCallback<Api['connectPartner']>(
    (raw) => {
      const code = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (code.length !== 6) return 'invalid';
      const formatted = `${code.slice(0, 3)}-${code.slice(3)}`;
      if (formatted === state.me.code) return 'self';
      // 2단계에서 서버로 코드 주인을 찾고, 이미 파트너가 있으면 막아요. 지금은 체험용 상대로 연결해요.
      dispatch({ type: 'partner', value: { nickname: '민지', code: formatted } });
      return 'ok';
    },
    [state.me.code],
  );

  const api = useMemo<Api>(
    () => ({
      state,
      createQuest,
      completeQuest,
      receiveDemoQuest,
      dismissEvent,
      setNickname,
      connectPartner,
      disconnectPartner,
      updateSettings,
    }),
    [state, createQuest, completeQuest, receiveDemoQuest, dismissEvent, setNickname, connectPartner, disconnectPartner, updateSettings],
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
  const day = sameDay ? '오늘' : d.toDateString() === tomorrow.toDateString() ? '내일' : `${d.getMonth() + 1}/${d.getDate()}`;
  return `${day} ${hm}까지`;
};

export const elapsedLabel = (q: Quest) => {
  if (!q.completedAt) return null;
  const min = Math.max(1, Math.round((q.completedAt - q.createdAt) / 60000));
  return min < 60 ? `소요 ${min}분` : `소요 ${Math.floor(min / 60)}시간 ${min % 60}분`;
};
