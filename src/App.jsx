import { useState } from 'react';
import './App.css';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

// 文字数を見た目の1文字（書記素クラスタ）単位で数える。
// String.length ではサロゲートペアの文字（𠮷・😀）が2文字、[...value].length でも
// ZWJ でつないだ絵文字（👨‍👩‍👧）や結合文字（か + ゛）が複数文字と数えられるため。
// Intl.Segmenter が使えない古いブラウザ（Firefox 124 以前など）では、コードポイント単位で数える
// （サロゲートペアは1文字になるが、ZWJ でつないだ絵文字や結合文字は複数文字と数えられる）。
const countChars = (value) => {
  if (typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter('ja', { granularity: 'grapheme' });
    return [...segmenter.segment(value)].length;
  }
  return [...value].length;
};

function App() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState({});
  const [isConfirm, setIsConfirm] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  // 前後の空白を除いた値。バリデーション・確認画面・送信データはすべてこの値を使う
  // （空白のみの入力は未入力として扱う）。入力欄には入力されたままの値を残す。
  const trimmedName = name.trim();
  const trimmedEmail = email.trim();
  const trimmedMessage = message.trim();

  const validate = () => {
    const newErrors = {};

    // 名前のバリデーション
    if (!trimmedName) {
      newErrors.name = '名前を入力してください';
    } else if (countChars(trimmedName) < 2) {
      newErrors.name = '名前は2文字以上で入力してください';
    } else if (countChars(trimmedName) > 50) {
      newErrors.name = '名前は50文字以内で入力してください';
    }

    // メールのバリデーション（ローカル部@ドメイン.TLD の形式で、空白や余分な @ を含まない）
    if (!trimmedEmail) {
      newErrors.email = 'メールアドレスを入力してください';
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      newErrors.email = '正しいメールアドレスを入力してください';
    }

    // メッセージのバリデーション
    if (!trimmedMessage) {
      newErrors.message = 'お問い合わせ内容を入力してください';
    } else if (countChars(trimmedMessage) < 10) {
      newErrors.message = 'お問い合わせ内容は10文字以上で入力してください';
    } else if (countChars(trimmedMessage) > 1000) {
      newErrors.message = 'お問い合わせ内容は1000文字以内で入力してください';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleConfirm = (e) => {
    e.preventDefault();
    if (validate()) {
      setIsConfirm(true);
    }
  };

  const handleBack = () => {
    setIsConfirm(false);
  };

  const handleSubmit = () => {
    // 送信処理（モック）
    console.log('送信データ:', {
      name: trimmedName,
      email: trimmedEmail,
      message: trimmedMessage,
    });
    setIsSubmitted(true);
  };

  // 送信完了画面
  if (isSubmitted) {
    return (
      <div className="container">
        <h1>送信完了</h1>
        <p>お問い合わせありがとうございます。</p>
        <p>内容を確認の上、担当者よりご連絡いたします。</p>
        <button className="confirm-button" style={{ marginTop: '20px' }} onClick={() => {
          setName('');
          setEmail('');
          setMessage('');
          setErrors({});
          setIsConfirm(false);
          setIsSubmitted(false);
        }}>新しいお問い合わせ</button>
      </div>
    );
  }

  // 確認画面
  if (isConfirm) {
    return (
      <div className="container">
        <h1>入力内容の確認</h1>
        <div className="confirm-item">
          <label>お名前</label>
          <p>{trimmedName}</p>
        </div>
        <div className="confirm-item">
          <label>メールアドレス</label>
          <p>{trimmedEmail}</p>
        </div>
        <div className="confirm-item">
          <label>お問い合わせ内容</label>
          <p>{trimmedMessage}</p>
        </div>
        <div className="button-group">
          <button type="button" onClick={handleBack} className="back-button">戻る</button>
          <button type="button" onClick={handleSubmit} className="submit-button">送信する</button>
        </div>
      </div>
    );
  }

  // 入力画面
  return (
    <div className="container">
      <h1>お問い合わせフォーム</h1>
      <form onSubmit={handleConfirm}>
        <div className="form-group">
          <label htmlFor="name">お名前 <span className="required">*</span></label>
          <input
            type="text"
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="山田 太郎"
          />
          {errors.name && <span className="error">{errors.name}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="email">メールアドレス <span className="required">*</span></label>
          <input
            type="text"
            id="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="example@example.com"
          />
          {errors.email && <span className="error">{errors.email}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="message">お問い合わせ内容 <span className="required">*</span></label>
          <textarea
            id="message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows="5"
            placeholder="お問い合わせ内容を入力してください"
          />
          {errors.message && <span className="error">{errors.message}</span>}
        </div>

        <button type="submit" className="confirm-button">確認画面へ</button>
      </form>
    </div>
  );
}

export default App;
