import { render, screen, fireEvent } from '@testing-library/react'
import App from './App'

const VALID = {
  name: '山田 太郎',
  email: 'taro@example.com',
  message: 'これはテスト用のお問い合わせ内容です。',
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

const goToConfirm = (values = VALID) => {
  fillForm(values)
  clickConfirm()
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
      expect(screen.getByText('お問い合わせフォーム')).toBeInTheDocument()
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
  })

  describe('バリデーション', () => {
    test('すべて未入力だと3つの必須エラーが表示され、確認画面に進まない', () => {
      render(<App />)
      clickConfirm()

      expect(screen.getByText('名前を入力してください')).toBeInTheDocument()
      expect(screen.getByText('メールアドレスを入力してください')).toBeInTheDocument()
      expect(screen.getByText('お問い合わせ内容を入力してください')).toBeInTheDocument()
      expect(screen.queryByText('入力内容の確認')).not.toBeInTheDocument()
    })

    describe('名前', () => {
      test.each([
        ['1文字', 'あ', '名前は2文字以上で入力してください'],
        ['51文字', 'あ'.repeat(51), '名前は50文字以内で入力してください'],
      ])('%s はエラーになる', (_, name, expected) => {
        render(<App />)
        goToConfirm({ ...VALID, name })
        expect(screen.getByText(expected)).toBeInTheDocument()
        expect(screen.queryByText('入力内容の確認')).not.toBeInTheDocument()
      })

      test.each([
        ['2文字', 'あい'],
        ['50文字', 'あ'.repeat(50)],
      ])('%s は通る', (_, name) => {
        render(<App />)
        goToConfirm({ ...VALID, name })
        expect(screen.getByText('入力内容の確認')).toBeInTheDocument()
      })
    })

    describe('メールアドレス', () => {
      test.each([
        ['@ がない', 'taro.example.com'],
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
        ['途中に空白がある', 'ta ro@example.com'],
      ])('%s（%s）はエラーになる', (_, email) => {
        render(<App />)
        goToConfirm({ ...VALID, email })
        expect(screen.getByText('正しいメールアドレスを入力してください')).toBeInTheDocument()
        expect(screen.queryByText('入力内容の確認')).not.toBeInTheDocument()
      })

      test.each([
        ['最短の形式', 'a@b.c'],
        ['ドメインが複数階層', 'taro@example.co.jp'],
        ['ローカル部に . と + を含む', 'taro.yamada+test@mail.example.com'],
      ])('%s（%s）は通る', (_, email) => {
        render(<App />)
        goToConfirm({ ...VALID, email })
        expect(screen.getByText('入力内容の確認')).toBeInTheDocument()
      })
    })

    describe('お問い合わせ内容', () => {
      test.each([
        ['9文字', 'あ'.repeat(9), 'お問い合わせ内容は10文字以上で入力してください'],
        ['1001文字', 'あ'.repeat(1001), 'お問い合わせ内容は1000文字以内で入力してください'],
      ])('%s はエラーになる', (_, message, expected) => {
        render(<App />)
        goToConfirm({ ...VALID, message })
        expect(screen.getByText(expected)).toBeInTheDocument()
        expect(screen.queryByText('入力内容の確認')).not.toBeInTheDocument()
      })

      test.each([
        ['10文字', 'あ'.repeat(10)],
        ['1000文字', 'あ'.repeat(1000)],
      ])('%s は通る', (_, message) => {
        render(<App />)
        goToConfirm({ ...VALID, message })
        expect(screen.getByText('入力内容の確認')).toBeInTheDocument()
      })
    })

    test('エラーを修正して再度確認すると確認画面に進む', () => {
      render(<App />)
      goToConfirm({ ...VALID, name: 'あ' })
      expect(screen.getByText('名前は2文字以上で入力してください')).toBeInTheDocument()

      fireEvent.change(getNameInput(), { target: { value: VALID.name } })
      clickConfirm()
      expect(screen.getByText('入力内容の確認')).toBeInTheDocument()
    })

    describe('空白の扱い', () => {
      test.each([
        ['半角スペース', '  '],
        ['全角スペース', '\u3000\u3000'],
        ['改行・タブ', '\n\t'],
      ])('%s のみの名前は未入力エラーになる', (_, name) => {
        render(<App />)
        goToConfirm({ ...VALID, name })
        expect(screen.getByText('名前を入力してください')).toBeInTheDocument()
      })

      test('前後の空白は名前の文字数に含めない', () => {
        render(<App />)
        goToConfirm({ ...VALID, name: '  あ  ' })
        expect(screen.getByText('名前は2文字以上で入力してください')).toBeInTheDocument()
      })

      test('空白のみのお問い合わせ内容は未入力エラーになる', () => {
        render(<App />)
        goToConfirm({ ...VALID, message: ' '.repeat(20) })
        expect(screen.getByText('お問い合わせ内容を入力してください')).toBeInTheDocument()
      })

      test('前後の空白はお問い合わせ内容の文字数に含めない', () => {
        render(<App />)
        goToConfirm({ ...VALID, message: `  ${'あ'.repeat(9)}  ` })
        expect(
          screen.getByText('お問い合わせ内容は10文字以上で入力してください'),
        ).toBeInTheDocument()
      })

      test('空白のみのメールアドレスは未入力エラーになる', () => {
        render(<App />)
        goToConfirm({ ...VALID, email: '   ' })
        expect(screen.getByText('メールアドレスを入力してください')).toBeInTheDocument()
      })

      test('前後に空白があっても形式が正しいメールアドレスは通る', () => {
        render(<App />)
        goToConfirm({ ...VALID, email: ' taro@example.com ' })
        expect(screen.getByText('入力内容の確認')).toBeInTheDocument()
      })
    })
  })

  describe('確認画面', () => {
    test('入力した内容が表示される', () => {
      render(<App />)
      goToConfirm()

      expect(screen.getByText('入力内容の確認')).toBeInTheDocument()
      expect(screen.getByText(VALID.name)).toBeInTheDocument()
      expect(screen.getByText(VALID.email)).toBeInTheDocument()
      expect(screen.getByText(VALID.message)).toBeInTheDocument()
    })

    test('「戻る」で入力画面に戻り、入力値が保持されている', () => {
      render(<App />)
      goToConfirm()
      fireEvent.click(screen.getByRole('button', { name: '戻る' }))

      expect(screen.getByText('お問い合わせフォーム')).toBeInTheDocument()
      expect(getNameInput()).toHaveValue(VALID.name)
      expect(getEmailInput()).toHaveValue(VALID.email)
      expect(getMessageInput()).toHaveValue(VALID.message)
    })

    test('「送信する」で送信データが渡され、完了画面に進む', () => {
      render(<App />)
      goToConfirm()
      fireEvent.click(screen.getByRole('button', { name: '送信する' }))

      expect(logSpy).toHaveBeenCalledWith('送信データ:', VALID)
      expect(screen.getByText('送信完了')).toBeInTheDocument()
    })
  })

  describe('前後の空白の除去', () => {
    const PADDED = {
      name: `  ${VALID.name}\u3000`,
      email: ` ${VALID.email}\t`,
      message: `\n  ${VALID.message}  \n`,
    }

    test('確認画面には前後の空白を除いた値が表示される', () => {
      render(<App />)
      goToConfirm(PADDED)

      expect(screen.getByText(VALID.name).textContent).toBe(VALID.name)
      expect(screen.getByText(VALID.email).textContent).toBe(VALID.email)
      expect(screen.getByText(VALID.message).textContent).toBe(VALID.message)
    })

    test('送信データは前後の空白を除いた値になる', () => {
      render(<App />)
      goToConfirm(PADDED)
      fireEvent.click(screen.getByRole('button', { name: '送信する' }))

      expect(logSpy).toHaveBeenCalledWith('送信データ:', VALID)
    })

    test('内容の途中の空白や改行は保持される', () => {
      const message = '1行目の内容です。\n\n  3行目の内容です。'
      render(<App />)
      goToConfirm({ ...VALID, name: '山田\u3000太郎', message: `  ${message}  ` })
      fireEvent.click(screen.getByRole('button', { name: '送信する' }))

      expect(logSpy).toHaveBeenCalledWith('送信データ:', {
        ...VALID,
        name: '山田\u3000太郎',
        message,
      })
    })

    test('「戻る」で入力画面に戻ると、入力欄には入力したままの値が残っている', () => {
      render(<App />)
      goToConfirm(PADDED)
      fireEvent.click(screen.getByRole('button', { name: '戻る' }))

      expect(getNameInput()).toHaveValue(PADDED.name)
      expect(getEmailInput()).toHaveValue(PADDED.email)
      expect(getMessageInput()).toHaveValue(PADDED.message)
    })
  })

  describe('送信完了画面', () => {
    test('「新しいお問い合わせ」で入力画面に戻り、入力値がリセットされる', () => {
      render(<App />)
      goToConfirm()
      fireEvent.click(screen.getByRole('button', { name: '送信する' }))
      fireEvent.click(screen.getByRole('button', { name: '新しいお問い合わせ' }))

      expect(screen.getByText('お問い合わせフォーム')).toBeInTheDocument()
      expect(getNameInput()).toHaveValue('')
      expect(getEmailInput()).toHaveValue('')
      expect(getMessageInput()).toHaveValue('')
    })

    test('リセット直後はエラーが表示されず、未入力のまま確認すると必須エラーが表示される', () => {
      render(<App />)
      goToConfirm()
      fireEvent.click(screen.getByRole('button', { name: '送信する' }))
      fireEvent.click(screen.getByRole('button', { name: '新しいお問い合わせ' }))

      expect(screen.queryByText('名前を入力してください')).not.toBeInTheDocument()
      clickConfirm()
      expect(screen.getByText('名前を入力してください')).toBeInTheDocument()
    })
  })
})
