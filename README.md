# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.

## 캘린더 공휴일

개인·공유 캘린더는 표시 중인 날짜가 속한 월별로 `GET /api/holidays?year=2026&month=05`를 요청합니다. 기존 Worker에 이 경로를 연결하면 Worker가 한국천문연구원 `getRestDeInfo`를 호출하고 `isHoliday`가 `Y`인 항목을 `[{ "date": "2026-05-05", "name": "어린이날" }]` 형식으로 반환합니다. 공휴일이 없는 정상 응답은 `[]`입니다. Worker의 Cache API는 정상 응답을 연월별로 24시간 저장합니다. [특일 정보 API](https://www.data.go.kr/data/15012690/openapi.do) · [Cloudflare Cache API](https://developers.cloudflare.com/workers/runtime-apis/cache/)

### 기존 Worker 연결

- 이 저장소에 추가한 `worker/holidays.js`의 `handleHolidayRequest`를 기존 Worker 진입점에서 가져옵니다. 기존 라우터에서 요청 경로가 `/api/holidays`일 때 `return handleHolidayRequest(request, env, ctx)`를 실행합니다. 운영에서는 프런트엔드와 같은 오리진에서 해당 경로가 기존 Worker에 전달되도록 연결합니다.
- 기존 Worker의 Wrangler 프로젝트에서 `npx wrangler secret put KASI_SERVICE_KEY`를 실행합니다. 이름이 지정된 Wrangler 환경을 사용하면 대상 환경에 `--env <이름>`을 붙입니다. 공공데이터포털의 **디코딩 키**를 입력합니다. Worker가 요청 URL을 구성할 때 URL 인코딩을 적용합니다. [Cloudflare Workers Secrets](https://developers.cloudflare.com/workers/configuration/secrets/)
- 사용량에 맞춰 기존 Worker에 `KASI_RATE_LIMITER` 바인딩을 설정할 수 있습니다. 제한은 캐시 미스에만 적용되며 `Retry-After`에 맞춰 60초 주기를 사용합니다. Cloudflare 위치별 제한이므로 전역 일일 호출량은 공공데이터포털에서 확인합니다. [Cloudflare Rate Limiting](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)
- 외부 호출 URL에는 API 인증키가 포함되므로 운영 추적 및 로그 수집에서 외부 요청의 쿼리 문자열이 저장되지 않도록 설정합니다. 쿼리 문자열을 제외할 수 없는 추적 설정에서는 자동 추적을 끕니다. [Cloudflare 추적 속성](https://developers.cloudflare.com/workers/observability/traces/spans-and-attributes/)

### 로컬 실행

프로젝트 루트의 Git에서 제외된 `.dev.vars`에 `KASI_SERVICE_KEY="발급받은 디코딩 키"`를 설정한 뒤 공휴일 Worker를 실행합니다.

```powershell
npx.cmd wrangler dev --config wrangler.local.jsonc
```

별도 PowerShell에서 Vite를 실행합니다. 공휴일 요청은 기본적으로 `http://127.0.0.1:8787`의 Worker에 전달됩니다.

```powershell
npm.cmd run dev
```

Wrangler가 다른 주소에서 실행 중이면 Vite를 시작하기 전에 `MY_DAY_WORKER_ORIGIN`에 해당 주소를 설정합니다. `.dev.vars`를 수정한 뒤에는 Worker를 다시 실행합니다.

### 검증 명령

```sh
node --test worker/holidays.test.js
npm run lint
npm run build
```
