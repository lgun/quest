// 설치 파일을 만들기 전에 버전의 마지막 숫자를 하나 올려요 (app.json, package.json).
// 사용: npm run bump          0.1.0 -> 0.1.1
//       npm run bump -- 0.2.0  원하는 버전으로
import { readFileSync, writeFileSync } from 'node:fs';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const write = (p, v) => writeFileSync(new URL(p, import.meta.url), JSON.stringify(v, null, 2) + '\n');

const app = read('../app.json');
const pkg = read('../package.json');
const [a, b, c] = app.expo.version.split('.').map(Number);
const next = process.argv[2] ?? `${a}.${b}.${c + 1}`;
if (!/^\d+\.\d+\.\d+$/.test(next)) throw new Error(`버전 모양이 아니에요: ${next}`);

console.log(`${app.expo.version} -> ${next}`);
app.expo.version = next;
pkg.version = next;
write('../app.json', app);
write('../package.json', pkg);
