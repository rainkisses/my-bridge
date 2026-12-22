# 보컬 연습 아카이브 v3.0.1 (`vocal/`)

개인용 가사·음정·호흡 연습 악보 PWA입니다. 배포 주소는 `https://rainkisses.github.io/my-bridge/vocal/`이며, 저장소 `rainkisses/my-bridge`의 `vocal/` 폴더가 그대로 배포됩니다.

## 수록곡 (6곡)
| id | 가수 / 곡명 | 키 | 박자·BPM | 음절 | 최저~최고음 |
|---|---|---|---|---|---|
| `wildflower` | 박효신 〈야생화〉 | Ab → Bb → C (3단 전조) | 12/8 · 46 | 340 | 1옥도 (C3) ~ 3옥도 (C5) (라이브 3옥도# C#5) |
| `firstsnow` | 마크툽 〈첫눈동화 (My First Snow)〉 | Eb Major | 6/8 · 49 | 412 | 0옥라# (A#2) ~ 3옥파 (F5) (가성 3옥솔 G5) |
| `byeol` | 임한별 〈이별하러 가는 길〉 | E Major | 4/4 · 68 | 352 | 0옥시 (B2) ~ 3옥레 (D5) |
| `saenggak` | 최유리 〈생각을 멈추다 보면〉 | C Major | 4/4 · 84 | 309 | 1옥파 (F3) ~ 3옥레 (D5) |
| `lovewinsall` | 아이유 〈Love wins all〉 | C → Db (후반 전조) | 4/4 · 100 | 360 | 1옥라 (A3) ~ 3옥솔# (G#5) |
| `oetori` | 아웃사이더 〈외톨이〉 | C minor | 4/4 · 125 | 917 | 1옥파 (F3) ~ 2옥시 (B4) |

> 〈겨울동화〉로 찾아도 마크툽 〈첫눈동화〉가 나옵니다(별칭).

## 표기 규칙
- **한 글자 = 한 음절.** 글자 위 배지가 그 글자의 음정입니다. 한 글자에서 음이 꺾이면 `난53>55>56`처럼 음을 이어 적고 화면에는 `2옥도·레·미`로 보여 줍니다.
- **호흡**: `|` = ∨ 숨, `||` = ∨∨ 긴 호흡.
- **코드**: 줄별 `chords: [{at, ch}]` (원키 기준, `at` = 줄의 몇 번째 글자부터 코드가 바뀌는지).

## 기능
- **키 조절**: −6~+6 반음. 바꾸면 음정 배지·헤더 통계(지금 키, 최고음, 최저음)·코드 이름·피아노 반주·섹션 조성 칩이 함께 바뀝니다.
- **♂ 남성키 / ♀ 여성키**: 원곡 성별(`artistGender`) 기준 빠른 전환(남↔여 기본 ±4 반음, 보통 ±3~±5).
- **내 음역 등록 · 추천 키**: `localStorage` 키 `vocal_shared_range_v1`(보컬루틴 앱과 공용).
  ```json
  { "lowMidi": 45, "highMidi": 69, "lowNote": "A2", "highNote": "A4", "voiceType": "바리톤", "updatedAt": "2026-12-22T00:00:00.000Z" }
  ```
  `voiceType`은 보컬루틴 앱과 같은 한국어 유형 이름(`베이스 · 바리톤 · 테너 · 알토 · 메조소프라노 · 소프라노`)이며, 예전 코드 값(`tenor` 등)이 들어 있어도 읽습니다. 등록 모달은 ① 피아노 건반·드롭다운으로 직접 선택 ② 마이크 피치 측정(권한/환경이 안 되면 직접 선택으로 자동 폴백). 곡마다 원곡 최고·최저음과 비교해 적합한 이동량(−6~+6 반음)을 계산해 추천합니다.
- **키 맞춤 검색 링크**: 유튜브 라이브 검색(라이브 + 현재 키/여자키·남자키 키워드), TJ·금영 노래방 검색. 영상 자체의 키는 바꿀 수 없어 검색어로 맞추고, 키 조절 연습은 내장 피아노 반주로 합니다.
- **장단 힌트**: 한 음(♪)은 짧은 막대, 한 글자에서 빠르게 꺾는 두 음(♬)은 두 줄 막대, 셋잇단 꺾기(³)는 3줄 막대+3. 글자 옆 세로 눈금은 박 경계, 굵은 눈금은 마디 시작(박자표 기준).
- **자동재생**: 곡별 BPM·박자에 맞춘 멜로디+피아노 코드 반주, 2박 카운트인, 속도(0.7×·0.85×·1.0×), 재생 모드(멜로디+코드 / 멜로디만 / 코드만), 섹션·줄 반복, 진행 바.
- **읽기 편의**: 한국식 2옥도 ↔ 영문 C4, 🔥 고음만(2옥솔# 이상), 글자 크기, 🔊 볼륨(0~100%, 컴프레서·리미터), 다크/라이트, 가수·곡명·별칭·가사 검색·정렬.
- **오류·개선 신고 · 신청곡**: web3forms + mailto/복사 폴백.
- **PWA**: `manifest.webmanifest`, `sw.js`(CACHE `vocal-archive-v3.0.1`), 192/512 아이콘(+maskable, apple-touch), 오프라인 캐시(network-first).

## 폴더 구조 (`vocal/`)
```
vocal/
  index.html            앱 본체(SPA 한 파일)
  manifest.webmanifest  PWA 매니페스트
  sw.js                 서비스워커(오프라인 캐시, CACHE vocal-archive-v3.0.1)
  icons/                icon-192.png · icon-512.png · icon-maskable-512.png · apple-touch-icon.png
  songs/                wildflower.js · firstsnow.js · byeol.js · saenggak.js · lovewinsall.js · oetori.js
  README.md             이 문서
```

## 곡 파일 메타
`id · artist · title · titleEn · aliases · year · released · added · order · artistGender('m'|'f') · key · keyNote · meter · bpm · range{low,high,extraLabel?,extra?} · credits · sections[]`
