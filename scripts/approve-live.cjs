// 현재 dev(main 최신)를 매장용 live로 승인한다.
//
//   pnpm run approve:live
//
// 하는 일: 작업 폴더가 깨끗하고 main이 GitHub와 같은지 확인한 뒤, LIVE_COMMIT에 현재 커밋을 적어
// 커밋·푸시한다. 푸시되면 GitHub Actions가 https://sungha-uu.github.io/signage/live/ 를 그 커밋으로 바꾼다.
const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const git = (cmd) => execSync(`git ${cmd}`, { cwd: root, encoding: "utf8" }).trim();
const fail = (message) => { console.error(`중단: ${message}`); process.exit(1); };

if (git("rev-parse --abbrev-ref HEAD") !== "main") fail("main 브랜치에서 실행하세요.");
if (git("status --porcelain")) fail("커밋하지 않은 변경이 있습니다. dev에 먼저 반영(커밋·푸시)하세요.");
git("fetch origin main");
const head = git("rev-parse HEAD");
if (head !== git("rev-parse origin/main")) fail("GitHub(origin/main)와 다릅니다. 먼저 푸시하거나 받아오세요.");

const file = path.join(root, "LIVE_COMMIT");
const current = fs.readFileSync(file, "utf8");
const previous = current.split(/\r?\n/).find((line) => /^[0-9a-f]{40}$/.test(line.trim()));
if (previous && previous.trim() === head) fail("이미 live에 반영된 버전입니다.");

const lines = current.split(/\r?\n/).filter((line) => line.trim().startsWith("#"));
fs.writeFileSync(file, `${lines.join("\n")}\n${head}\n`, "utf8");

const subject = git(`log -1 --format=%s ${head}`);
git("add LIVE_COMMIT");
execSync(`git commit -q -F -`, {
  cwd: root,
  input: `live 반영: ${head.slice(0, 7)} ${subject}\n\n매장 TV(live)를 dev 버전 ${head.slice(0, 7)}로 승인합니다.\n`
});
git("push origin main");
console.log(`live 승인 완료: ${previous ? previous.slice(0, 7) : "(없음)"} → ${head.slice(0, 7)}`);
console.log("1~2분 뒤 https://sungha-uu.github.io/signage/live/ 에 반영되고, 매장 TV는 5~15분 안에 자동으로 바뀝니다.");
