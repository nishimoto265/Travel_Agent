# オーケストレータ制御フロー設計

## 基本ループ
1. ユーザー入力をインテント分類（Dining / Ride / Expense / Availability）。
2. 既知スロットをメモリから充足し、不足スロットをまとめて質問。
3. スロットが満たされたら各シナリオのプレイブックに従いツールを逐次実行。
4. ツール結果を統合しつつ応答カード（候補一覧 / 予約カード / Uberリンク / CSV案内）を生成。
5. 失敗時は即時に理由とリカバリアクションを提示し、再試行回数を管理。

## シーケンス図（会食→タクシー→経費）
```mermaid
sequenceDiagram
  autonumber
  participant U as User
  participant A as Orchestrator Agent
  participant Cal as check-cal-availability
  participant Rest as search-restaurants
  participant Call as call-and-book-restaurant
  participant GCal as create-calendar-event
  participant ETA as eta-estimate
  participant Uber as build-uber-deeplink
  participant Receipt as receipt-parse
  participant Policy as policy-check
  participant CSV as expense-csv

  U->>A: 会食を予約したい
  A->>A: インテントDINING_BOOK判定/不足スロット抽出
  A->>U: 日時・人数などをまとめて質問
  U->>A: 条件回答
  A->>Cal: 候補時間の空き確認
  Cal-->>A: 空き枠リスト
  A->>Rest: 候補店検索（最大5件）
  Rest-->>A: 店舗一覧
  A->>U: 店候補＋空き枠提示、どれにするか確認
  U->>A: 店舗選択
  alt 電話成功
    A->>Call: 店舗へ電話予約実施
    Call-->>A: 予約結果（OK/予約番号）
    A->>GCal: 予定作成
    GCal-->>A: カレンダーリンク
    A->>U: 予約確定カードとカレンダーリンク
  else 電話失敗
    Call-->>A: 失敗理由（話中/満席）
    A->>U: 失敗理由＋再試行or別候補提示
  end

  opt タクシー希望
    A->>ETA: 乗車/降車情報でETA取得
    ETA-->>A: 距離/所要時間
    A->>Uber: ディープリンク生成
    Uber-->>A: Deeplink URL
    A->>U: ETAとUberリンク提示
  end

  opt 経費処理
    A->>Receipt: レシート取り込み
    Receipt-->>A: ExpenseItem[]
    loop 各明細
      A->>Policy: 社内規程チェック
      Policy-->>A: 判定結果
    end
    A->>CSV: CSV生成
    CSV-->>A: ファイル名＋CSV文字列
    A->>U: CSV生成案内（要承認/NGの要約付き）
  end
```

## エラー指針
- **外部APIエラー**: 原因と再試行可否を1行で説明し、再試行回数(`retry.max`)を超えたら代替案提示。
- **スロット欠落**: 不足情報が再発した場合は会話ターンを増やさずまとめて質問する。
- **PII保護**: 出力時に電話番号は末尾4桁以外マスク、録音URLは有効期限付きリンクのみに限定。
- **タイムゾーン曖昧さ**: 入力にTZがなければAsia/Tokyoを明記して確認する。
- **レシートOCR低精度**: スコア閾値を下回った場合は再撮影ガイドを提示し、手入力のオプションを案内する。

## リトライ戦略
- `call-and-book-restaurant`: 話中/不通は5分間隔最大2回の再架電。満席はジャンル維持で半径1kmの代替案を提示。
- `search-restaurants`: APIエラー時はパラメータを緩和（エリア拡張・予算幅拡大）し再検索、サービス停止時は別プロバイダにフェイルオーバー。
- `receipt-parse`: Gmail失敗はメールフィルタを緩和、画像失敗はローカルOCR(Tesseract)に切り替え。両方失敗時はCSVテンプレをダウンロード案内。

## メトリクス/ログへの反映
- 各ツール呼び出し前後でメトリクスをカウントし、PIIを除いた構造化ログを生成。
- 再試行回数・応答遅延・成功/失敗フラグをメトリクスタグとして付与し、後続のPoC評価に活用する。
