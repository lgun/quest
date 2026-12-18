export type FrameHandle = { send: (m: object) => void };
export type FrameMessage = { type: string; [k: string]: unknown };
