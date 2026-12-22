import { render, screen, fireEvent } from '@testing-library/react'
import App from './App'

const VALID = {
  name: '山田 太郎',
  email: 'taro@example.com',
  message: 'これはテスト用のお問い合わせ内容です。',
}

// 前後に空白（半角・全角・タブ・改行）を付けた入力値。trim すると VALID と一致する
const PADDED = {
  name: `  ${VALID.name}\u3000`,
  email: ` ${VALID.email}\t`,
  message: `\n  ${VALID.message}  \n`,
}

// 空白のみの入力値（未入力として扱われるべきもの）
const WHITESPACE_ONLY = [
  ['半角スペース', '   '],
  ['全角スペース', '\u3000\u3000'],
  ['タブ', '\t\t'],
  ['改行', '\n\n'],
  ['空白の混在', ' \u3000\t\n'],
]

// 見た目は1文字だが、String.length やコードポイント数では複数と数えられる文字
const MULTI_CODE_UNIT_CHARS = [
  ['サロゲートペアの漢字', '𠮷'],
  ['サロゲートペアの絵文字', '😀'],
  ['ZWJ でつないだ絵文字', '👨\u200d👩\u200d👧'],
  ['肌の色を指定した絵文字', '👍🏽'],
  ['国旗の絵文字', '🇯🇵'],
  ['結合文字の濁点を使ったかな', 'か\u3099'],
]

// 上限の境界値テストに使う、最もコード単位の多い1文字
const FAMILY_EMOJI = '👨\u200d👩\u200d👧'

// Intl.Segmenter が使えない古いブラウザを再現する（Segmenter 以外の Intl の機能はそのまま使える）。
// 解除は afterEach の vi.unstubAllGlobals() で行う
const stubIntlWithoutSegmenter = () => {
  vi.stubGlobal('Intl', Object.create(Intl, { Segmenter: { value: undefined } }))
}

const TITLE = {
  input: 'お問い合わせフォーム',
  confirm: '入力内容の確認',
  complete: '送信完了',
}

const getNameInput = () => screen.getByLabelText(/お名前/)
const getEmailInput = () => screen.getByLabelText(/メールアドレス/)
const getMessageInput = () => screen.getByLabelText(/お問い合わせ内容/)

const fillForm = ({ name = '', email = '', message = '' } = {}) => {
  fireEvent.change(getNameInput(), { target: { value: name } })
  fireEvent.change(getEmailInput(), { target: { value: email } })
  fireEvent.change(getMessageInput(), { target: { value: message } })
}

const clickConfirm = () =>
  fireEvent.click(screen.getByRole('button', { name: '確認画面へ' }))
const clickBack = () => fireEvent.click(screen.getByRole('button', { name: '戻る' }))
const clickSubmit = () =>
  fireEvent.click(screen.getByRole('button', { name: '送信する' }))
const clickNewInquiry = () =>
  fireEvent.click(screen.getByRole('button', { name: '新しいお問い合わせ' }))

const goToConfirm = (values = VALID) => {
  fillForm(values)
  clickConfirm()
}

const goToComplete = (values = VALID) => {
  goToConfirm(values)
  clickSubmit()
}

const expectStayOnInput = () => {
  expect(screen.getByText(TITLE.input)).toBeInTheDocument()
  expect(screen.queryByText(TITLE.confirm)).not.toBeInTheDocument()
}

describe('App', () => {
  let logSpy

  beforeEach(() => {
    logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
  })

  afterEach(() => {
    logSpy.mockRestore()
  })

  describe('入力画面', () => {
    test('フォームのタイトルが表示される', () => {
      render(<App />)
      expect(screen.getByText(TITLE.input)).toBeInTheDocument()
    })

    test('3つの入力欄と確認ボタンが表示される', () => {
      render(<App />)
      expect(getNameInput()).toBeInTheDocument()
      expect(getEmailInput()).toBeInTheDocument()
      expect(getMessageInput()).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '確認画面へ' })).toBeInTheDocument()
    })

    test('初期状態ではエラーメッセージが表示されない', () => {
      const { container } = render(<App />)
      expect(container.querySelector('.error')).not.toBeInTheDocument()
    })

    test('初期状態では入力欄が空になっている', () => {
      render(<App />)
      expect(getNameInput()).toHaveValue('')
      expect(getEmailInput()).toHaveValue('')
      expect(getMessageInput()).toHaveValue('')
    })
  })

  describe('バリデーション', () => {
    test('すべて未入力だと3つの必須エラーが表示され、確認画面に進まない', () => {
      render(<App />)
      clickConfirm()

      expect(screen.getByText('名前を入力してください')).toBeInTheDocument()
      expect(screen.getByText('メールアドレスを入力してください')).toBeInTheDocument()
      expect(screen.getByText('お問い合わせ内容を入力してください')).toBeInTheDocument()
      expectStayOnInput()
    })

    test('すべて正しく入力すると確認画面に進む', () => {
      render(<App />)
      goToConfirm()
      expect(screen.getByText(TITLE.confirm)).toBeInTheDocument()
    })

    describe('名前', () => {
      test('未入力は必須エラーになり、確認画面に進まない', () => {
        render(<App />)
        goToConfirm({ ...VALID, name: '' })
        expect(screen.getByText('名前を入力してください')).toBeInTheDocument()
        expectStayOnInput()
      })

      test.each(WHITESPACE_ONLY)('%s のみ（%j）は未入力エラーになり、確認画面に進まない', (_, name) => {
        render(<App />)
        goToConfirm({ ...VALID, name })
        expect(screen.getByText('名前を入力してください')).toBeInTheDocument()
        expectStayOnInput()
      })

      test.each([
        ['下限未満', 1, '名前は2文字以上で入力してください'],
        ['上限超過', 51, '名前は50文字以内で入力してください'],
      ])('%s（%i文字）はエラーになり、確認画面に進まない', (_, length, expected) => {
        render(<App />)
        goToConfirm({ ...VALID, name: 'あ'.repeat(length) })
        expect(screen.getByText(expected)).toBeInTheDocument()
        expectStayOnInput()
      })

      test.each([
        ['下限ちょうど', 2],
        ['上限ちょうど', 50],
      ])('%s（%i文字）は通る', (_, length) => {
        render(<App />)
        goToConfirm({ ...VALID, name: 'あ'.repeat(length) })
        expect(screen.getByText(TITLE.confirm)).toBeInTheDocument()
      })

      test.each([
        ['trim 後が1文字', '  あ  ', '名前は2文字以上で入力してください'],
        ['trim 後が51文字', `\u3000${'あ'.repeat(51)}\u3000`, '名前は50文字以内で入力してください'],
      ])('前後の空白は文字数に含めない: %s（%j）はエラーになる', (_, name, expected) => {
        render(<App />)
        goToConfirm({ ...VALID, name })
        expect(screen.getByText(expected)).toBeInTheDocument()
        expectStayOnInput()
      })

      test.each([
        ['trim 後が2文字', '  あい  '],
        ['trim 後が50文字', `\u3000${'あ'.repeat(50)}\u3000`],
      ])('前後の空白は文字数に含めない: %s（%j）は通る', (_, name) => {
        render(<App />)
        goToConfirm({ ...VALID, name })
        expect(screen.getByText(TITLE.confirm)).toBeInTheDocument()
      })

      describe('見た目の1文字を1文字と数える', () => {
        test.each(MULTI_CODE_UNIT_CHARS)('%s（%s）1文字だけは文字数不足エラーになり、確認画面に進まない', (_, char) => {
          render(<App />)
          goToConfirm({ ...VALID, name: char })
          expect(screen.getByText('名前は2文字以上で入力してください')).toBeInTheDocument()
          expectStayOnInput()
        })

        test.each(MULTI_CODE_UNIT_CHARS)('%s（%s）2文字は通る', (_, char) => {
          render(<App />)
          goToConfirm({ ...VALID, name: char.repeat(2) })
          expect(screen.getByText(TITLE.confirm)).toBeInTheDocument()
        })

        test('ZWJ でつないだ絵文字 50文字は通る', () => {
          render(<App />)
          goToConfirm({ ...VALID, name: FAMILY_EMOJI.repeat(50) })
          expect(screen.getByText(TITLE.confirm)).toBeInTheDocument()
        })

        test('ZWJ でつないだ絵文字 51文字は文字数超過エラーになり、確認画面に進まない', () => {
          render(<App />)
          goToConfirm({ ...VALID, name: FAMILY_EMOJI.repeat(51) })
          expect(screen.getByText('名前は50文字以内で入力してください')).toBeInTheDocument()
          expectStayOnInput()
        })
      })

      describe('Intl.Segmenter が使えない環境ではサロゲートペアの文字を1文字と数える', () => {
        beforeEach(stubIntlWithoutSegmenter)
        afterEach(() => vi.unstubAllGlobals())

        test.each([
          ['下限未満', 1, '名前は2文字以上で入力してください'],
          ['上限超過', 51, '名前は50文字以内で入力してください'],
        ])('%s（𠮷 × %i）はエラーになり、確認画面に進まない', (_, length, expected) => {
          render(<App />)
          goToConfirm({ ...VALID, name: '𠮷'.repeat(length) })
          expect(screen.getByText(expected)).toBeInTheDocument()
          expectStayOnInput()
        })

        test.each([
          ['下限ちょうど', 2],
          ['上限ちょうど', 50],
        ])('%s（𠮷 × %i）は通る', (_, length) => {
          render(<App />)
          goToConfirm({ ...VALID, name: '𠮷'.repeat(length) })
          expect(screen.getByText(TITLE.confirm)).toBeInTheDocument()
        })
      })
    })

    describe('メールアドレス', () => {
      test('未入力は必須エラーになり、確認画面に進まない', () => {
        render(<App />)
        goToConfirm({ ...VALID, email: '' })
        expect(screen.getByText('メールアドレスを入力してください')).toBeInTheDocument()
        expectStayOnInput()
      })

      test.each(WHITESPACE_ONLY)('%s のみ（%j）は未入力エラーになり、確認画面に進まない', (_, email) => {
        render(<App />)
        goToConfirm({ ...VALID, email })
        expect(screen.getByText('メールアドレスを入力してください')).toBeInTheDocument()
        expectStayOnInput()
      })

      test.each([
        ['@ がない', 'taro.example.com'],
        ['全角の ＠ を使っている', 'taro＠example.com'],
        ['ドメインに . がない', 'taro@example'],
        ['ドメインが . だけ', 'a@.'],
        ['ドメインがない', '.@'],
        ['@ と . だけ', '@@..'],
        ['ローカル部がない', '@example.com'],
        ['@ の後ろが空', 'taro@'],
        ['ドメインが . で始まる', 'taro@.com'],
        ['ドメインが . で終わる', 'taro@example.'],
        ['. が連続する', 'taro@example..com'],
        ['@ が2つある', 'taro@@example.com'],
        ['@ が離れて2つある', 'taro@mail@example.com'],
        ['途中に半角スペースがある', 'ta ro@example.com'],
        ['途中に全角スペースがある', 'ta\u3000ro@example.com'],
        ['途中にタブがある', 'taro@exa\tmple.com'],
      ])('%s（%j）はエラーになり、確認画面に進まない', (_, email) => {
        render(<App />)
        goToConfirm({ ...VALID, email })
        expect(screen.getByText('正しいメールアドレスを入力してください')).toBeInTheDocument()
        expectStayOnInput()
      })

      test.each([
        ['最短の形式', 'a@b.c'],
        ['ドメインが複数階層', 'taro@example.co.jp'],
        ['ローカル部に . と + を含む', 'taro.yamada+test@mail.example.com'],
        ['大文字・数字・ハイフンを含む', 'Taro-01@Example-Mail.COM'],
        ['前後に空白がある', ' taro@example.com\t'],
      ])('%s（%j）は通る', (_, email) => {
        render(<App />)
        goToConfirm({ ...VALID, email })
        expect(screen.getByText(TITLE.confirm)).toBeInTheDocument()
      })
    })

    describe('お問い合わせ内容', () => {
      test('未入力は必須エラーになり、確認画面に進まない', () => {
        render(<App />)
        goToConfirm({ ...VALID, message: '' })
        expect(screen.getByText('お問い合わせ内容を入力してください')).toBeInTheDocument()
        expectStayOnInput()
      })

      test.each([...WHITESPACE_ONLY, ['10文字以上の空白', ' \u3000\t\n'.repeat(5)]])(
        '%s のみ（%j）は未入力エラーになり、確認画面に進まない',
        (_, message) => {
          render(<App />)
          goToConfirm({ ...VALID, message })
          expect(screen.getByText('お問い合わせ内容を入力してください')).toBeInTheDocument()
          expectStayOnInput()
        },
      )

      test.each([
        ['下限未満', 9, 'お問い合わせ内容は10文字以上で入力してください'],
        ['上限超過', 1001, 'お問い合わせ内容は1000文字以内で入力してください'],
      ])('%s（%i文字）はエラーになり、確認画面に進まない', (_, length, expected) => {
        render(<App />)
        goToConfirm({ ...VALID, message: 'あ'.repeat(length) })
        expect(screen.getByText(expected)).toBeInTheDocument()
        expectStayOnInput()
      })

      test.each([
        ['下限ちょうど', 10],
        ['上限ちょうど', 1000],
      ])('%s（%i文字）は通る', (_, length) => {
        render(<App />)
        goToConfirm({ ...VALID, message: 'あ'.repeat(length) })
        expect(screen.getByText(TITLE.confirm)).toBeInTheDocument()
      })

      test.each([
        ['trim 後が9文字', `  ${'あ'.repeat(9)}  `, 'お問い合わせ内容は10文字以上で入力してください'],
        ['trim 後が1001文字', `\n${'あ'.repeat(1001)}\n`, 'お問い合わせ内容は1000文字以内で入力してください'],
      ])('前後の空白は文字数に含めない: %s はエラーになる', (_, message, expected) => {
        render(<App />)
        goToConfirm({ ...VALID, message })
        expect(screen.getByText(expected)).toBeInTheDocument()
        expectStayOnInput()
      })

      test.each([
        ['trim 後が10文字', `  ${'あ'.repeat(10)}  `],
        ['trim 後が1000文字', `\n${'あ'.repeat(1000)}\n`],
      ])('前後の空白は文字数に含めない: %s は通る', (_, message) => {
        render(<App />)
        goToConfirm({ ...VALID, message })
        expect(screen.getByText(TITLE.confirm)).toBeInTheDocument()
      })

      test('途中の改行は文字数に含める（改行込みで10文字なら通る）', () => {
        render(<App />)
        goToConfirm({ ...VALID, message: 'あいう\nえお\nかきく' })
        expect(screen.getByText(TITLE.confirm)).toBeInTheDocument()
      })

      describe('見た目の1文字を1文字と数える', () => {
        test.each(MULTI_CODE_UNIT_CHARS)('%s（%s）9文字は文字数不足エラーになり、確認画面に進まない', (_, char) => {
          render(<App />)
          goToConfirm({ ...VALID, message: char.repeat(9) })
          expect(
            screen.getByText('お問い合わせ内容は10文字以上で入力してください'),
          ).toBeInTheDocument()
          expectStayOnInput()
        })

        test.each(MULTI_CODE_UNIT_CHARS)('%s（%s）10文字は通る', (_, char) => {
          render(<App />)
          goToConfirm({ ...VALID, message: char.repeat(10) })
          expect(screen.getByText(TITLE.confirm)).toBeInTheDocument()
        })

        test('ZWJ でつないだ絵文字 1000文字は通る', () => {
          render(<App />)
          goToConfirm({ ...VALID, message: FAMILY_EMOJI.repeat(1000) })
          expect(screen.getByText(TITLE.confirm)).toBeInTheDocument()
        })

        test('ZWJ でつないだ絵文字 1001文字は文字数超過エラーになり、確認画面に進まない', () => {
          render(<App />)
          goToConfirm({ ...VALID, message: FAMILY_EMOJI.repeat(1001) })
          expect(
            screen.getByText('お問い合わせ内容は1000文字以内で入力してください'),
          ).toBeInTheDocument()
          expectStayOnInput()
        })
      })

      describe('Intl.Segmenter が使えない環境ではサロゲートペアの文字を1文字と数える', () => {
        beforeEach(stubIntlWithoutSegmenter)
        afterEach(() => vi.unstubAllGlobals())

        test.each([
          ['下限未満', 9, 'お問い合わせ内容は10文字以上で入力してください'],
          ['上限超過', 1001, 'お問い合わせ内容は1000文字以内で入力してください'],
        ])('%s（😀 × %i）はエラーになり、確認画面に進まない', (_, length, expected) => {
          render(<App />)
          goToConfirm({ ...VALID, message: '😀'.repeat(length) })
          expect(screen.getByText(expected)).toBeInTheDocument()
          expectStayOnInput()
        })

        test.each([
          ['下限ちょうど', 10],
          ['上限ちょうど', 1000],
        ])('%s（😀 × %i）は通る', (_, length) => {
          render(<App />)
          goToConfirm({ ...VALID, message: '😀'.repeat(length) })
          expect(screen.getByText(TITLE.confirm)).toBeInTheDocument()
        })
      })
    })

    describe('エラー表示', () => {
      test('不正な項目のエラーだけが表示され、正しい項目にはエラーが出ない', () => {
        render(<App />)
        goToConfirm({ ...VALID, email: 'invalid' })

        expect(screen.getByText('正しいメールアドレスを入力してください')).toBeInTheDocument()
        expect(screen.queryByText(/^名前/)).not.toBeInTheDocument()
        expect(screen.queryByText(/^お問い合わせ内容は/)).not.toBeInTheDocument()
        expect(screen.queryByText('お問い合わせ内容を入力してください')).not.toBeInTheDocument()
      })

      test('エラーを修正して再度確認すると確認画面に進む', () => {
        render(<App />)
        goToConfirm({ ...VALID, name: 'あ' })
        expect(screen.getByText('名前は2文字以上で入力してください')).toBeInTheDocument()

        fireEvent.change(getNameInput(), { target: { value: VALID.name } })
        clickConfirm()
        expect(screen.getByText(TITLE.confirm)).toBeInTheDocument()
      })

      test('一部のエラーだけ修正すると、修正した項目のエラーは消え、残りのエラーは表示されたまま入力画面に留まる', () => {
        render(<App />)
        goToConfirm({ ...VALID, name: '', email: '' })

        fireEvent.change(getNameInput(), { target: { value: VALID.name } })
        clickConfirm()

        expect(screen.queryByText('名前を入力してください')).not.toBeInTheDocument()
        expect(screen.getByText('メールアドレスを入力してください')).toBeInTheDocument()
        expectStayOnInput()
      })

      test('別の理由のエラーになると、エラーメッセージが新しい内容に置き換わる', () => {
        render(<App />)
        goToConfirm({ ...VALID, name: '' })

        fireEvent.change(getNameInput(), { target: { value: 'あ' } })
        clickConfirm()

        expect(screen.queryByText('名前を入力してください')).not.toBeInTheDocument()
        expect(screen.getByText('名前は2文字以上で入力してください')).toBeInTheDocument()
      })

      test('バリデーションエラー時は送信処理が呼ばれない', () => {
        render(<App />)
        clickConfirm()
        expect(logSpy).not.toHaveBeenCalled()
      })
    })
  })

  describe('確認画面', () => {
    test('入力した内容が表示される', () => {
      render(<App />)
      goToConfirm()

      expect(screen.getByText(TITLE.confirm)).toBeInTheDocument()
      expect(screen.getByText(VALID.name)).toBeInTheDocument()
      expect(screen.getByText(VALID.email)).toBeInTheDocument()
      expect(screen.getByText(VALID.message)).toBeInTheDocument()
    })

    test('前後の空白を除いた値が表示される', () => {
      render(<App />)
      goToConfirm(PADDED)

      expect(screen.getByText(VALID.name).textContent).toBe(VALID.name)
      expect(screen.getByText(VALID.email).textContent).toBe(VALID.email)
      expect(screen.getByText(VALID.message).textContent).toBe(VALID.message)
    })

    test('入力欄と「確認画面へ」ボタンは表示されない', () => {
      render(<App />)
      goToConfirm()

      expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: '確認画面へ' })).not.toBeInTheDocument()
    })

    test('確認画面に進んだだけでは送信処理が呼ばれない', () => {
      render(<App />)
      goToConfirm()
      expect(logSpy).not.toHaveBeenCalled()
    })

    describe('戻る', () => {
      test('入力画面に戻り、入力値が保持されている', () => {
        render(<App />)
        goToConfirm()
        clickBack()

        expect(screen.getByText(TITLE.input)).toBeInTheDocument()
        expect(getNameInput()).toHaveValue(VALID.name)
        expect(getEmailInput()).toHaveValue(VALID.email)
        expect(getMessageInput()).toHaveValue(VALID.message)
      })

      test('入力欄には前後の空白も含めて入力したままの値が残っている', () => {
        render(<App />)
        goToConfirm(PADDED)
        clickBack()

        expect(getNameInput()).toHaveValue(PADDED.name)
        expect(getEmailInput()).toHaveValue(PADDED.email)
        expect(getMessageInput()).toHaveValue(PADDED.message)
      })

      test('一度エラーになった後に確認画面へ進んでから戻ると、以前のエラーは表示されない', () => {
        const { container } = render(<App />)
        goToConfirm({ ...VALID, name: '' })
        goToConfirm()
        clickBack()

        expect(container.querySelector('.error')).not.toBeInTheDocument()
      })

      test('戻って内容を修正すると、修正後の内容が確認画面に表示される', () => {
        const name = '佐藤 花子'
        render(<App />)
        goToConfirm()
        clickBack()
        fireEvent.change(getNameInput(), { target: { value: name } })
        clickConfirm()

        expect(screen.getByText(TITLE.confirm)).toBeInTheDocument()
        expect(screen.getByText(name)).toBeInTheDocument()
        expect(screen.queryByText(VALID.name)).not.toBeInTheDocument()
      })

      test('戻って不正な値に修正すると、エラーになり確認画面に進まない', () => {
        render(<App />)
        goToConfirm()
        clickBack()
        fireEvent.change(getEmailInput(), { target: { value: 'invalid' } })
        clickConfirm()

        expect(screen.getByText('正しいメールアドレスを入力してください')).toBeInTheDocument()
        expectStayOnInput()
      })

      test('戻っただけでは送信処理が呼ばれない', () => {
        render(<App />)
        goToConfirm()
        clickBack()
        expect(logSpy).not.toHaveBeenCalled()
      })
    })

    describe('送信する', () => {
      test('送信データが渡され、完了画面に進む', () => {
        render(<App />)
        goToConfirm()
        clickSubmit()

        expect(logSpy).toHaveBeenCalledWith('送信データ:', VALID)
        expect(screen.getByText(TITLE.complete)).toBeInTheDocument()
      })

      test('送信処理は1回だけ呼ばれる', () => {
        render(<App />)
        goToComplete()
        expect(logSpy).toHaveBeenCalledTimes(1)
      })

      test('送信データは前後の空白を除いた値になる', () => {
        render(<App />)
        goToComplete(PADDED)
        expect(logSpy).toHaveBeenCalledWith('送信データ:', VALID)
      })

      test('送信データでは途中の空白や改行は保持される', () => {
        const message = '1行目の内容です。\n\n  3行目の内容です。'
        render(<App />)
        goToComplete({ ...VALID, name: '山田\u3000太郎', message: `  ${message}  ` })

        expect(logSpy).toHaveBeenCalledWith('送信データ:', {
          ...VALID,
          name: '山田\u3000太郎',
          message,
        })
      })

      test('戻って修正してから送信すると、修正後の内容が送信される', () => {
        const email = 'hanako@example.jp'
        render(<App />)
        goToConfirm()
        clickBack()
        fireEvent.change(getEmailInput(), { target: { value: email } })
        clickConfirm()
        clickSubmit()

        expect(logSpy).toHaveBeenCalledWith('送信データ:', { ...VALID, email })
      })
    })
  })

  describe('送信完了画面', () => {
    test('完了メッセージと「新しいお問い合わせ」ボタンが表示される', () => {
      render(<App />)
      goToComplete()

      expect(screen.getByText(TITLE.complete)).toBeInTheDocument()
      expect(screen.getByText('お問い合わせありがとうございます。')).toBeInTheDocument()
      expect(screen.getByText('内容を確認の上、担当者よりご連絡いたします。')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '新しいお問い合わせ' })).toBeInTheDocument()
    })

    test('確認画面の内容とボタンは表示されない', () => {
      render(<App />)
      goToComplete()

      expect(screen.queryByText(TITLE.confirm)).not.toBeInTheDocument()
      expect(screen.queryByText(VALID.name)).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: '送信する' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: '戻る' })).not.toBeInTheDocument()
    })

    describe('新しいお問い合わせ', () => {
      test('入力画面に戻り、入力値がリセットされる', () => {
        render(<App />)
        goToComplete()
        clickNewInquiry()

        expect(screen.getByText(TITLE.input)).toBeInTheDocument()
        expect(getNameInput()).toHaveValue('')
        expect(getEmailInput()).toHaveValue('')
        expect(getMessageInput()).toHaveValue('')
      })

      test('リセット直後はエラーが表示されない', () => {
        const { container } = render(<App />)
        goToConfirm({ ...VALID, name: '' })
        goToComplete()
        clickNewInquiry()

        expect(container.querySelector('.error')).not.toBeInTheDocument()
      })

      test('リセット後に未入力のまま確認すると必須エラーが表示され、確認画面に進まない', () => {
        render(<App />)
        goToComplete()
        clickNewInquiry()
        clickConfirm()

        expect(screen.getByText('名前を入力してください')).toBeInTheDocument()
        expect(screen.getByText('メールアドレスを入力してください')).toBeInTheDocument()
        expect(screen.getByText('お問い合わせ内容を入力してください')).toBeInTheDocument()
        expectStayOnInput()
      })

      test('リセット後に新しい内容で再度送信すると、新しい内容が送信される', () => {
        const next = {
          name: '佐藤 花子',
          email: 'hanako@example.jp',
          message: '2回目のお問い合わせ内容です。',
        }
        render(<App />)
        goToComplete()
        clickNewInquiry()
        goToComplete(next)

        expect(logSpy).toHaveBeenCalledTimes(2)
        expect(logSpy).toHaveBeenLastCalledWith('送信データ:', next)
        expect(screen.getByText(TITLE.complete)).toBeInTheDocument()
      })
    })
  })
})
