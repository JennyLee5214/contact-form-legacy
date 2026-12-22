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
- バリデーション仕様（いずれも前後の空白を `trim()` した値で判定。空白のみは未入力扱い）:
  - 名前: 必須、2〜50 文字
  - メール: 必須、`EMAIL_PATTERN`（`ローカル部@ドメイン.TLD` 形式、空白・複数の `@`・空のドメインラベル不可）に一致すること（`input type="text"`）
  - お問い合わせ内容: 必須、10〜1000 文字
  - 文字数は `countChars()`（`Intl.Segmenter` の `granularity: 'grapheme'`）で見た目の 1 文字（書記素クラスタ）単位に数える。`String.length` ではサロゲートペアの文字（`𠮷`・`😀`）が、`[...value].length` でも ZWJ でつないだ絵文字（`👨‍👩‍👧`）や結合文字（か + `゛`）が複数文字になるため使わない
  - `Intl.Segmenter` が使えない古いブラウザ（Firefox 124 以前など）では、`countChars()` はコードポイント単位（`[...value].length`）で数えるフォールバックになる。判定は呼び出しごとに行うので、テストでは `vi.stubGlobal` で `Intl.Segmenter` を消して再現できる（テスト内の `stubIntlWithoutSegmenter`）
  - state には入力値をそのまま保持する（「戻る」で入力欄は入力したままの値に戻る）。`trimmedName` / `trimmedEmail` / `trimmedMessage` をレンダーごとに算出し、バリデーション・確認画面の表示・送信データはすべてこの trim 済みの値を使う
- 「新しいお問い合わせ」ボタンでは全 state をインラインでリセットしている。

## テスト

- Vitest の設定は `vite.config.js` の `test` セクションにある（`environment: 'jsdom'`, `globals: true`）。`describe` / `test` / `expect` は import 不要。
- `src/setupTests.js` で `@testing-library/jest-dom/vitest` を読み込み、`toBeInTheDocument` などのマッチャーを有効化している。
- `@testing-library/user-event` は未導入。ユーザー操作のテストには `@testing-library/react` の `fireEvent` を使うか、必要に応じて追加する。
- テストファイルでは ESLint に `globals.vitest` を設定済み（`eslint.config.js`）。変更後は `npm test` と `npm run lint` の両方を通すこと。

## テストルール

### 網羅性（正常系・異常系・境界値）

- 仕様を追加・変更したら、**正常系**（通る入力）と**異常系**（エラーになる入力）の両方をテストする。
- 文字数などの範囲がある仕様は、**境界の両側**をセットでテストする。例: 名前 2〜50 文字なら 1 / 2 / 50 / 51 文字。
- 未入力は空文字だけでなく、**空白のみ**（半角スペース・全角スペース `　`・改行・タブ）もテストする。
- エラー時は「エラーメッセージが出ること」と「確認画面に**進まないこと**」の両方を検証する。
- 既知の不具合を見つけたら、誤った挙動をテストで固定せず `test.todo` で残し、修正時に通常のテストへ置き換える。

### 可読性

- テスト名は日本語で、条件と期待結果が分かる形にする（例: `空白のみのお問い合わせ内容は未入力エラーになる`）。テスト名と検証内容を一致させる。
- `describe` は画面（入力画面 / 確認画面 / 送信完了画面）と機能（バリデーション > 項目ごと）で分ける。同じ対象のテストを複数の `describe` に分散させない。
- 入力値だけが違うテストは `test.each` でまとめる。各ケースには「何が違うのか」の説明を付け、テスト名に `%s（%s）` で説明と値の両方を出す。
- 1 テスト 1 観点。テスト本文は「準備 → 操作 → 検証」の順に書く。
- 全角スペースなど見分けにくい文字はエスケープ（`　`）で書く。

### 独立性

- 各テストで `render(<App />)` から始め、他のテストの実行結果や順序に依存しない。
- テスト間で共有する値は読み取り専用の定数（`VALID` など）に限る。ミュータブルな状態をテストの外に置かない。
- スパイ・モックは `beforeEach` で作成し `afterEach` で `mockRestore()` する。

### 保守性

- 要素の取得はユーザーから見える情報で行う: 入力欄は `getByLabelText`、ボタンは `getByRole('button', { name })`、文言は `getByText`。クラス名・DOM 構造への依存は最小限にする（`.error` の不在確認など、代替がない場合のみ）。
- 正しい入力値は `VALID` を基準にし、検証したい項目だけを上書きする（`{ ...VALID, name: 'あ' }`）。
- 操作は既存のヘルパー（`fillForm` / `clickConfirm` / `goToConfirm`）を使い、同じ操作手順をテストごとに書き直さない。新しい定型操作が出てきたらヘルパーに追加する。
- 存在しないことの確認は `queryBy*` + `not.toBeInTheDocument()`、存在することの確認は `getBy*` を使う。
- `getByText` は前後の空白を正規化して一致させるため、表示値が trim されているかの検証は `.textContent` を `toBe` で比較する。

### 状態遷移

- 画面は 入力 → 確認 → 完了 の順に遷移する。遷移ごとに、遷移後の画面の見出し（`お問い合わせフォーム` / `入力内容の確認` / `送信完了`）で現在の画面を検証する。
- 以下の遷移とその前後の state は必ずテストで担保する:
  - 入力 → 確認: バリデーション成功時のみ遷移する。失敗時は入力画面に留まる
  - 確認 → 入力（戻る）: 入力値が入力したまま保持される
  - 確認 → 完了（送信する）: trim 済みの送信データが渡される
  - 完了 → 入力（新しいお問い合わせ）: 入力値・エラーがすべてリセットされる
- エラー表示 → 修正 → 再確認で遷移できることのように、一度失敗した後の回復もテストする。
- 遷移の仕組み（`isConfirm` / `isSubmitted` などの state）を直接検証せず、画面に表示される内容で検証する。リファクタリングで state の持ち方を変えてもテストが壊れないようにするため。

### モックの方針

- モックは外部との境界（送信処理）に限定し、`App` 内部の関数や state はモックしない。
- 現在の送信処理は `console.log` のモックなので、`vi.spyOn(console, 'log').mockImplementation(() => {})` で出力を抑止し、`toHaveBeenCalledWith('送信データ:', {...})` で送信データを検証する。
- 送信処理を API 呼び出しなどに切り出した場合は、`console.log` のスパイをやめ、切り出した送信関数を `vi.mock` / `vi.spyOn` でモックする形に置き換える。その際は送信中・送信失敗のケースもテストに追加する。
- 不要になったモックやスパイは残さない。
