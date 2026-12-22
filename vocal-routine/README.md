# 보컬루틴 v1.0.1 (`vocal-routine/`)

가족·지인 테스트용 **보컬 트레이닝 루틴 PWA** 1차 기본 틀입니다. 배포 주소는 `https://rainkisses.github.io/my-bridge/vocal-routine/`이며, 저장소 `rainkisses/my-bridge`의 `vocal-routine/` 폴더가 그대로 배포됩니다. 같은 도메인의 연습 악보(`../vocal/`)와 `localStorage`로 내 음역을 공유합니다.

- 비용 0원 정적 PWA(서버·계정·로그인 없음). 스포티파이 없이 **유튜브 검색 링크 + 즐겨찾기**만 사용합니다.
- 마이크 입력·음정 분석은 전부 기기 안에서 처리하며 어디에도 전송하지 않습니다.
- 제작사 CI는 미정이므로 `app.js` 맨 위 `BRAND_CONFIG` 한 곳(`appName`·`tagline`·`studio`·`version`)만 바꾸면 화면·푸터에 반영됩니다.

## 화면과 기능 (1차 MVP)

| 화면 | 내용 |
|---|---|
| **홈** | 오늘의 추천 루틴 히어로 카드(원클릭 시작·단계 미리보기), 최근 7일 연습 막대·스트릭·오늘 완료 표시, `보컬 연습 악보 열기`(`../vocal/`)·내 음역 바로가기, 즐겨찾는 루틴, 루틴 프리셋 5종 |
| **루틴 › 프리셋 5종** | 출근 전 5분 목풀기(5분)·기본기 15분·노래방 전 워밍업 10분·고음 준비 20분·쿨다운 5분. 카드에서 즐겨찾기(★), 상세 시트에서 단계별 안내·근거 있는 순서(복식호흡 → 허밍 → 립·텅트릴 → 스케일 → 쿨다운) 확인, `내 루틴으로 복사` |
| **루틴 › 내 루틴** | 18개 운동 항목 라이브러리에서 추가, 순서 ▲▼ 변경, 시간 ±15초(15초~5분), 삭제, 이름 지정 후 저장(`localStorage`). 프리셋 복사로 시작 가능 |
| **진행(세션) 타이머** | 단계별 가이드 문구·팁·남은 시간 링(원형), 호흡 단계는 들이쉬기/내쉬기 확장·수축 애니메이션, 일시정지/계속하기 · 건너뛰기 · 다음 단계 · 끝내기, 다음 단계 미리보기, Wake Lock(지원 기기에서 `화면 유지` 표시), 종료 요약(완료/건너뜀/시간·스트릭) |
| **가이드 사운드(Web Audio)** | 스케일 업다운 반음 상승(5음계·아르페지오·8음계~1.5옥타브, 내 음역이 있으면 그 아래쪽에서 시작해 편한 상한에서 상승 멈춤), 호흡 카운트 비프(4-6 / 4-8), 메트로놈(56/66/72 BPM), 사이렌 글라이드(상행/하행), 볼륨 슬라이더(0~100%, 저장) |
| **내 음역** | ① 마이크 피치 측정(YIN, 실시간 음명·Hz·센트·안정도, 1.5초 안정 시 자동 캡처, 권한 거부/미지원 시 안전 폴백) ② 드롭다운 + 피아노 건반(C2~C6, 옥타브 이동, 소리 미리듣기) → `가까운 유형`(참고용) 계산 → 저장 |
| **영상** | 추천 유튜브 검색 12종(워밍업·복식호흡·립트릴·텅트릴·허밍·빨대·5음계·아르페지오·고음·쿨다운·노래방 전·남자 키), 내 유튜브 즐겨찾기 추가/삭제(`youtu.be`·`watch`·`shorts`·`live`·ID 인식), 단계 화면의 `유튜브로 보기` 검색 링크 |
| **PWA** | `manifest.webmanifest`(standalone·아이콘 192/512/maskable·share_target), `sw.js`(`vocal-routine-v1.0.1`, network-first·오프라인 폴백·셸 자가 복구), 앱 설치 버튼·iOS 홈 화면 추가 안내(standalone에서는 자동 숨김), `icons/` |

## 공용 `localStorage` 명세

| 키 | 형식 | 설명 |
|---|---|---|
| **`vocal_shared_range_v1`** | `{ lowMidi, highMidi, lowNote, highNote, voiceType, updatedAt }` | **연습 악보(`vocal/`)와 공유하는 내 음역.** `lowMidi`/`highMidi`는 MIDI 번호(C4=60), `lowNote`/`highNote`는 과학적 표기(`A2`), `voiceType`은 한국어 가까운 유형(`베이스·바리톤·테너·알토·메조소프라노·소프라노`), `updatedAt`은 ISO 8601. 보컬루틴은 저장·변경 시 `storage` 이벤트로 다른 탭에도 반영 |
| `vocal_routine_history_v1` | `[{ id, date, ts, name, source, durationSec, stepsDone, stepsSkipped, stepsTotal }]` | 연습 기록(20초 이상 또는 끝까지 마친 세션만 저장, 최근 200건) |
| `vocal_routine_custom_v1` | `[{ id, name, blocks:[{ item, sec }], createdAt, updatedAt }]` | 내 루틴 |
| `vocal_routine_favs_v1` | `["preset:basic15", "custom:<id>", …]` | 즐겨찾는 루틴 |
| `vocal_routine_yt_v1` | `[{ id, vid, title, author, url, addedAt }]` | 유튜브 즐겨찾기 |
| `vocal_routine_settings_v1` | `{ volume }` | 가이드 볼륨(0~100) |

## 폴더 구조

```
vocal-routine/
  index.html            앱 셸(스크린 구조 · 세션 오버레이)
  style.css             디자인 시스템(다크 기본 · OS 라이트 자동 · 384/390 모바일 최적화 · 가로 넘침 0)
  app.js                데이터(운동 18종·프리셋 5종)·렌더·Web Audio·YIN 피치·타이머·저장
  manifest.webmanifest  PWA 매니페스트(share_target 포함)
  sw.js                 서비스 워커(CACHE vocal-routine-v1.0.1)
  icons/                icon-192.png · icon-512.png · icon-maskable-512.png · apple-touch-icon.png
  README.md             이 문서
```

- 로컬 검증 스크립트·스크린샷은 `work/vocal-routine-build/`(로컬 전용)과 `browser/vocal-routine-*.png`에만 두며 `vocal-routine/`에는 넣지 않습니다.
- 점검용 공개 핸들: `window.VocalRoutine`(상태·프리셋·`weekStats()`·`classifyVoice()`·`Sess`·`Sound`·`Meas`).

## 알려진 한계·메모

- 알람: 정적 PWA는 앱이 닫힌 뒤 정시 알람이 불가능합니다. 앱 내 타이머 + Wake Lock이 1차 범위이며, 정기 리마인드는 Pickle 예약 알림·캘린더(.ics) 등과 함께 쓰는 것을 전제로 합니다.
- 마이크 측정은 참고용입니다(가성/진성 구분 불가·기기 입력 지연). "진단"이 아니라 연습 보조입니다.
- 유튜브 영상 자체의 키는 바꿀 수 없어 검색 링크로 연결합니다(키 조절 연습은 `vocal/` 악보의 내장 피아노·추천 키 사용).
- 같은 도메인 `vocal/` 앱의 서비스 워커는 활성화 때 동일 출처의 다른 캐시를 지우는 구조입니다(기존 코드). 보컬루틴은 이를 대비해 내비게이션 때 앱 셸을 조용히 다시 채우고(`ensureShell`), 보컬루틴의 서비스 워커는 자기 캐시(`vocal-routine-*`)만 정리합니다.
