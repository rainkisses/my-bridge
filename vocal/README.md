# 보컬 연습 아카이브 v2.1 (`work/vocal-archive/`)

기존 단일곡 뷰어(`work/wildflower-vocal-practice.html`)를 멀티곡 PWA로 확장한 아카이브입니다.

## 수록곡
| id | 가수 / 곡명 | 키 | 상태 |
|---|---|---|---|
| `wildflower` | 박효신 〈야생화〉 | Ab → Bb → C (3단 전조) | 검수본 (기존 분석 재정비) |
| `firstsnow` | 마크툽 (Maktub) 〈첫눈동화 (My First Snow)〉 | Eb Major | 자동 전사 초안 |
| `byeol` | 임한별 〈이별하러 가는 길〉 | E Major | 자동 전사 초안 |

> 〈겨울동화〉로 요청된 곡은 마크툽의 공식 곡명 〈첫눈동화 (My First Snow)〉(2023-12-03)입니다. 검색에서 "겨울동화" 별칭으로도 찾힙니다.

## 핵심 규칙
- **1칸 = 1음**: 모든 칸(음절·박)에 음정 배지 1개. 멜리즈마는 모음 분리(`-`)로, 길게 끄는 음은 `~` 칸으로 나눔.
- **줄바꿈 = 전달력**: 호흡·의미 단위로 줄을 나눔(각 줄이 화면의 한 줄).
- **정렬·검색**: 수록순 / 가수 가나다순 / 곡명 가나다순 / 최근 발매순 / 최고음순, 가수·곡명·별칭·가사 검색.
- **오류·개선 신고 · 신청곡 접수**: 각 줄 "신고" 자동 프리필, web3forms(기존 도감 공개 키) + mailto/복사 폴백.
- **PWA**: `manifest.webmanifest`, `sw.js`, 192/512 아이콘(+maskable, apple-touch). 오프라인 캐시 동작.
- **피아노 기준음**: 마스터 `DynamicsCompressorNode` + 소프트 리미터 + 배음(기음·2·3·4·6·8배음) 보강. 상단 `🔊` 슬라이더(기본 90%, 0~100%)로 조절.
- **v2.1 자동플레이·피아노 코드 반주**: ▶ 전체 자동재생(0.7×/0.85×/1.0×) · 섹션별 ▶ 재생 · 줄별 ▶ 반복 · 재생 모드(멜로디+코드 / 멜로디만 / 코드만(반주)) · 줄 위 코드 진행 표시 + 현재 코드/칸 강조 + 자동 스크롤 · 왼손 코드 보이싱(`chords` 데이터: 원키 기준, 예 `Ab`, `Eb/G`, `Fm7`, `DbM7`).

## 폴더 구조
```
work/vocal-archive/
  index.html            앱 본체(SPA 한 파일)
  manifest.webmanifest  PWA 매니페스트
  sw.js                 서비스워커(오프라인 캐시, CACHE 버전 관리)
  icons/                icon-192.png · icon-512.png · icon-maskable-512.png · apple-touch-icon.png
  songs/                wildflower.js · firstsnow.js · byeol.js  (곡 데이터, 코드와 분리)
  SONG_TEMPLATE.json    새 곡 초안 템플릿
  GUIDE_FOR_DANDI_YAMU.md  단디·야무 협업용 곡 추가 규격
  shots/                Playwright 검증 스크린샷·리포트
```

## 데이터 빌드 재현 (선택)
분석·빌드 스크립트는 `work/vocal-archive-build/`에 있습니다.
- `analyze2.py` (pYIN 피치 추적), `align_dp2.py` (LRC 줄 타이밍 + 음절 DP 정렬), `postprocess.py` (음정 런 → 토큰), `build_songs.py` (v1 야생화 데이터 재정비 + 3곡 JS 생성)
- 코드: `chordlib.py`(코드 파서·보이싱·화성 일치율), `chord_spec.py`(줄별 코드 지정), `add_chords.py`(검증·주입·`chord_fit_report.json`)
- 테스트: `test_full.py` (정렬·검색·토글·모달·PWA 오프라인·겹침/넘침), `test_all_songs.py` (3곡 × 데스크톱/모바일 토글·피아노 음량 실측), `test_v21.py` (자동플레이·속도·재생모드·일시정지/정지·섹션/줄 재생·AnalyserNode 피크/RMS·클리핑·모바일 레이아웃)
