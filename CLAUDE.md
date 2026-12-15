# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 概要

React 19 + Vite 7 で作られた日本語のお問い合わせフォーム（JavaScript / JSX、TypeScript なし）。バックエンドはなく、送信処理は `console.log` によるモック。リポジトリ名の通り「レガシー」なコードで、リファクタリング対象として扱われることを想定している。

## コマンド

```bash
npm run dev       # 開発サーバー起動
npm run build     # 本番ビルド（dist/ に出力）
npm run preview   # ビルド結果のプレビュー
npm run lint      # ESLint（flat config: eslint.config.js）
npm test          # Vitest を一回実行（watch なし: vitest run）

# 単一ファイル / 単一テストの実行
npx vitest run src/App.test.jsx
npx vitest run -t "フォームのタイトルが表示される"
```

## アーキテクチャ

- すべてのロジックと UI は `src/App.jsx` の単一コンポーネント `App` に集約されている。
- 画面遷移はルーターではなく 2 つの boolean state で切り替える:
  - `isSubmitted === true` → 送信完了画面
  - `isConfirm === true` → 確認画面
  - それ以外 → 入力画面
  早期 return の順序（完了 → 確認 → 入力）がそのまま画面の優先順位になっている。
- フォーム値（`name` / `email` / `message`）は個別の `useState` で管理。`validate()` がエラーメッセージを `errors` state にセットし、成功時のみ確認画面へ進む。
- バリデーション仕様:
  - 名前: 必須、2〜50 文字
  - メール: 必須、`@` と `.` を含むこと（簡易チェック、`input type="text"`）
  - お問い合わせ内容: 必須、10〜1000 文字
- 「新しいお問い合わせ」ボタンでは全 state をインラインでリセットしている。

## テスト

- Vitest の設定は `vite.config.js` の `test` セクションにある（`environment: 'jsdom'`, `globals: true`）。`describe` / `test` / `expect` は import 不要。
- `src/setupTests.js` で `@testing-library/jest-dom/vitest` を読み込み、`toBeInTheDocument` などのマッチャーを有効化している。
- `@testing-library/user-event` は未導入。ユーザー操作のテストには `@testing-library/react` の `fireEvent` を使うか、必要に応じて追加する。
