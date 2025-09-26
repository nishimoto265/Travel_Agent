# 実装計画（30h想定）

## フェーズ1: 設計 / 2h
- [x] `docs/requirement.md`と`docs/requirement.yaml`の内容を同期させ、レビュー観点を洗い出す
  - レビュー観点メモ: API提供元の冗長化、Twilio録音データの保持ポリシー、PIIマスキングポリシー、レシートOCRの精度評価指標、Uberリンク生成時のエリア対応確認
- [x] ツールIF・ドメインモデルのZodスキーマ雛形を設計する
  - 雛形ファイル: `docs/zod_schemas.ts`
- [x] Orchestratorの制御フローとエラー指針をシーケンス図にまとめる
  - 設計メモ: `docs/orchestrator_flow.md`

## フェーズ2: 会食検索 / 3h
- [ ] `search-restaurants`用のHot PepperまたはぐるなびAPIクライアントを実装する
- [ ] レスポンス正規化（`Place`型）と評価指標（距離・予算適合度）を整備する
- [ ] API失敗時のフォールバックロジックとテストケースを追加する

## フェーズ3: カレンダー連携 / 3h
- [ ] Google Calendar API連携のサービスラッパを実装（OAuth認証フロー含む）
- [ ] `check-cal-availability`での空き時間マージロジックを実装・単体テスト
- [ ] `create-calendar-event`での再実行時の重複検出処理を実装する

## フェーズ4: 電話予約 / 10h
- [ ] Twilio通話フロー（発信・録音・STT/TTS）のPoCを構築する
- [ ] `call-and-book-restaurant`のステートマシン（再架電・聞き返し）を実装する
- [ ] 通話ログと録音URLの保存レイヤを実装し、個人情報をマスキングする
- [ ] 台本テンプレに合わせたプロンプト生成と自動要約を実装する

## フェーズ5: タクシー / 3h
- [ ] Google Maps Distance Matrix等を使った`eta-estimate`ロジックを実装する
- [ ] `build-uber-deeplink`のURL生成と検証ユーティリティを整備する
- [ ] 必要に応じた乗車予定のカレンダー連携を追加する

## フェーズ6: 経費処理 / 6h
- [ ] Gmailメール解析と画像OCRパイプラインを組み合わせた`receipt-parse`を実装する
- [ ] `policy-check`での社内規程ルール（金額・時間帯等）を実装する
- [ ] `expense-csv`出力時のカラム定義と検証テストを作成する

## フェーズ7: 仕上げ / 3h
- [ ] Unified Orchestrator Agentに各ツールを接続し、会話シナリオE2Eテストを実施する
- [ ] 失敗時リカバリエッジケース（API失敗・満席・レシート不鮮明）のE2E検証
- [ ] READMEとデモ用スクリプトを更新し、動作手順と注意事項を追記する

## 横断チェック
- [ ] .envテンプレとSecrets管理方針をドキュメント化する
- [ ] ロギング・メトリクス基盤の収集ポイントを可視化する
- [ ] セキュリティ・法令配慮項目（録音同意・個人情報管理）をレビューする
