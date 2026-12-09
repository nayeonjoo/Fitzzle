# Fitzzle

Fitzzle은 옷장 아이템을 시각적으로 탐색하고 조건에 맞는 코디를 추천하는 웹 프로젝트입니다.

- 시연 사이트: https://fitzzle.nayeonjoo.workers.dev/
- 프론트엔드: React, TypeScript, Vite, Tailwind CSS
- 배포 및 서버: Cloudflare Workers
- AI: Google Gemini API를 이용한 아이템 이미지 정리 및 정면 착장 이미지 생성
- 추천: 아이템, 날씨, 일정 및 스타일을 활용하는 규칙 기반 점수 방식
- 데이터: 브라우저 localStorage 및 IndexedDB (기기 간 자동 동기화 없음)

## 실행

Node.js 설치 후 패키지를 설치하고 개발 서버를 시작합니다.

```sh
npm install
npm run dev -- --host 127.0.0.1 --port 8446
```

Windows PowerShell에서 `npm` 실행이 차단되면 `npm.cmd`를 사용하세요.

AI 기능에는 서버 환경변수 `GEMINI_API_KEY`가 필요합니다. 키를 소스 코드에 넣거나 저장소에 올리지 마세요. Gemini 호출에는 사용량에 따른 요금이 발생할 수 있습니다. Cloudflare 배포 시 키를 Worker secret으로 설정합니다.

## 제한 사항

- 착장 이미지는 AI 생성 정면 이미지이며 실제 3D 가상 피팅이 아닙니다.
- 아이템 특징과 추천 조건은 태그와 규칙을 활용하며 모든 의복이나 상황을 완벽하게 이해하지 못할 수 있습니다.
- API에 대한 인증 및 총비용 제한은 공개 운영 전에 추가로 보강해야 합니다.
