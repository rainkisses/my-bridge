# 보컬 연습 아카이브 v2.3.2 (`vocal/`)

기존 단일곡 뷰어(`work/wildflower-vocal-practice.html`)를 멀티곡 PWA로 확장한 아카이브입니다. 배포 주소는 `https://rainkisses.github.io/my-bridge/vocal/`이며, 저장소 `rainkisses/my-bridge`의 `vocal/` 폴더가 그대로 배포됩니다(로컬 작업 사본: `work/vocal-archive/`).

## 수록곡 (v2.3.2, 6곡)
| id | 가수 / 곡명 | 키 | 박자·BPM | 상태 |
|---|---|---|---|---|
| `wildflower` | 박효신 〈야생화〉 | Ab → Bb → C (3단 전조) | 12/8 · 46 | 검수본 |
| `firstsnow` | 마크툽 (Maktub) 〈첫눈동화 (My First Snow)〉 | Eb Major | 6/8 · 49 | 자동 전사 초안 (v2.2 줄바꿈 재정비) |
| `byeol` | 임한별 〈이별하러 가는 길〉 | E Major | 4/4 · 68 | 자동 전사 초안 (v2.2 줄바꿈 재정비·v2.3.1 호흡 1곳 정정) |
| `saenggak` | 최유리 〈생각을 멈추다 보면〉 | C Major | 4/4 · 84 | 자동 전사 초안 (v2.3 추가·v2.3.2 호흡·조성·반복 통일) |
| `lovewinsall` | 아이유 (IU) 〈Love wins all〉 | C → Db (3:30~ 전조) | 4/4 · 100 | 자동 전사 초안 (v2.3 추가·v2.3.2 호흡·조성·후렴 통일·후렴 2 후반 4줄 추정 코드) |
| `oetori` | 아웃사이더 〈외톨이〉 | C minor | 4/4 · 125 | 자동 전사 초안·랩 곡 (v2.3 추가, 본인 유튜브 가사 정정 반영·v2.3.2 호흡·조성·코드 통일) |

> 〈겨울동화〉로 요청된 곡은 마크툽의 공식 곡명 〈첫눈동화 (My First Snow)〉(2023-12-03)입니다. 검색에서 "겨울동화" 별칭으로도 찾힙니다.

## 핵심 규칙
- **1칸 = 1음**: 모든 칸(음절·박)에 음정 배지 1개. 멜리즈마는 모음 분리(`-`)로, 길게 끄는 음은 `~` 칸으로 나눔.
- **줄바꿈 = 전달력**: 공개 가사의 호흡·의미 단위로 줄을 나눔(각 줄이 화면의 한 줄, 8~14음절 권장, 단어 중간 호흡·한 칸 줄 금지). 반복 후렴은 줄바꿈·코드 진행을 통일.
- **정렬·검색**: 수록순 / 가수 가나다순 / 곡명 가나다순 / 최근 발매순 / 최고음 높은 순(분석 최고음·가성 포함), 가수·곡명·별칭·가사 검색.
- **오류·개선 신고 · 신청곡 접수**: 각 줄 "신고" 자동 프리필, web3forms(기존 도감 공개 키) + mailto/복사 폴백.
- **PWA**: `manifest.webmanifest`, `sw.js`, 192/512 아이콘(+maskable, apple-touch). 오프라인 캐시, 첫 화면 `📲 앱 설치` 버튼.
- **피아노 기준음**: 마스터 `DynamicsCompressorNode` + 소프트 리미터 + 배음(기음·2·3·4·6·8배음) 보강. 상단 `🔊` 슬라이더(기본 90%, 0~100%, 1% 단위).
- **v2.1 자동플레이·피아노 코드 반주**: ▶ 전체 자동재생(0.7×/0.85×/1.0×) · 섹션별 ▶ 재생 · 줄별 ▶ 반복 · 재생 모드(멜로디+코드 / 멜로디만 / 코드만(반주)) · 줄 위 코드 진행 표시 + 현재 코드/칸 강조 · 왼손 코드 보이싱(`chords` 데이터: 원키 기준, 예 `Ab`, `Eb/G`, `Fm7`, `DbM7`).
- **v2.3 추가**: 최유리 〈생각을 멈추다 보면〉·아이유 〈Love wins all〉·아웃사이더 〈외톨이〉(본인 유튜브 정정 가사 반영) 수록.
- **v2.3.2 수정**: 신규 3곡 호흡(`|`)·섹션 `key` 채움 · 옥타브 튐 보정과 `range` 재산출(〈생각을 멈추다 보면〉 low E3→F3, 〈Love wins all〉 low G3→A3) · 반복 구간 코드·`at`·토큰 통일(후렴 1·2, 프리코러스) · 〈생각을 멈추다 보면〉 절→프리코러스 경계 정리 · 〈외톨이〉 후렴 2 도입 `놔두다간` 정정·후렴 1 마지막 줄 32칸→13칸 · 곡 화면 도구 모음 데스크톱 한 줄 정렬. 칸 수 3,112(생각을 멈추다 보면 335·Love wins all 449·외톨이 917).
- **v2.3.1 수정**: `chords` 없는 줄에서 앞 줄 코드 초기화(코드 없이 재생) · 속도 변경 재시작 시 카운트인 미재생 · `audit()` `at` 정수 검사·`chords` 누락 경고 · 곡 화면 상단 '자동 전사 초안' 배지·안내 배너, 추정 코드 줄 메모 · 〈외톨이〉 가사 정정 근거 강도 구분 · 〈이별하러 가는 길〉 1절 7줄 단어 중간 호흡 제거.
- **v2.2 개선**: 시작 전 2박 카운트인 · 진행 바(현재 위치/남은 시간) · 줄 경계 같은 코드 재타격 제거 및 마디 기준 재타격 · 베이스 2옥+상성부 3옥 고정 보이싱 · 곡별 BPM/박자 확정 · 속도 변경 시 줄 반복 시작점/일시정지 유지 · 화면 밖으로 나갈 때만 자동 스크롤 · `localStorage` 검증 · `VocalArchive.audit()` 확장(코드·`~`·모음 분리·range·중복 검사) · `VocalArchive.chordFit()` 공개 · `m7b5` 파서 · 〈첫눈동화〉·〈이별하러 가는 길〉 줄바꿈/호흡 재정비, 〈야생화〉 1절 차용 코드(`Dbm6/Ab`·`Eb7sus4`) 반영.

## 폴더 구조 (`vocal/`)
```
vocal/
  index.html            앱 본체(SPA 한 파일)
  manifest.webmanifest  PWA 매니페스트
  sw.js                 서비스워커(오프라인 캐시, CACHE vocal-archive-v2.3.2)
  icons/                icon-192.png · icon-512.png · icon-maskable-512.png · apple-touch-icon.png
  songs/                wildflower.js · firstsnow.js · byeol.js · saenggak.js · lovewinsall.js · oetori.js  (곡 데이터, 코드와 분리)
  SONG_TEMPLATE.json    새 곡 초안 템플릿
  GUIDE_FOR_DANDI_YAMU.md  단디·야무 협업용 곡 추가 규격(v2.3.2)
  README.md             이 문서
```

## 데이터 빌드 재현 (로컬 전용, 저장소 미포함)
분석·빌드 스크립트와 Playwright 검증 스크린샷(`shots/`)은 로컬 `work/vocal-archive-build/`·`work/vocal-archive/shots/`에만 두며 `vocal/`에는 넣지 않습니다.
- `analyze2.py` (pYIN 피치 추적), `align_dp2.py` (LRC 줄 타이밍 + 음절 DP 정렬), `postprocess.py` (음정 런 → 토큰), `build_songs.py` (곡 데이터 생성)
- 코드: `chordlib.py`(코드 파서·일치율), `chord_spec.py`(줄별 코드 지정), `add_chords.py`(검증·주입), `v22_relines.py`(v2.2 줄바꿈·코드 통일·차용 코드)
- 검증: 앱 내장 `VocalArchive.audit()` · `VocalArchive.chordFit()` + Playwright `test_v231.py`·`test_v232.py` (데스크톱 1280×800 · 모바일 375×667)
