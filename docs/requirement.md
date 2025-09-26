# 日本向け「旅行計画エージェント」要件定義 & 実装手順（電話AI予約対応）

> **対象**：日帰り～宿泊の国内旅行。
> **方式**：チャット主導で計画 → 空き時間提案 → 交通・宿・現地予約（API or 電話AI） → 行程をGoogleカレンダー登録 → 立替の**割り勘**（レシートOCR）。
> **結論**：**実現可能**。予約APIが無い領域は**Twilio音声通話＋STT/TTS**で自動電話予約にフォールバックします（法令・同意は順守）。Twilioでの発信・WebSocket音声ストリーミング（Media Streams）により、**会話の逐次理解と自動応答**が可能です。([Twilio][1])

---

## 1) ユースケース（代表例）

* **行き先未定の週末日帰り**：嗜好ヒアリング → 候補地提示 → 所要・費用比較（電車/車） → 駐車場 or 乗換案内 → レストランを**API検索 or 電話予約** → 行程をカレンダーに登録。
* **1～2泊の小旅行**：日程の**空き**（Google Calendar）を見ながら候補日提示 → 宿の**空室/料金API**で比較 → 電車/バス/車を比較 → **必要なら電話AIで予約** → 行程登録＋割り勘台帳作成。([Google for Developers][2])

---

## 2) 外部API／データ源（日本前提）

* **移動・乗換・所要**

  * **NAVITIME API**：ドアtoドアのルート検索、1対多/多対1、公共交通特別券（青春18きっぷ等）指定にも対応。交通費用途にも実績。([Navitime API SDK][3])
  * **駅すぱあと API**：乗換案内・**交通費計算・定期代**をAPIで提供（90日評価版あり）。([api-info.ekispert.com][4])
  * **Google Distance Matrix**：交通モード別の距離・所要。**driving**は`departure_time`指定で**渋滞考慮の所要（duration_in_traffic）**が取得可。([Google for Developers][5])
* **宿（空室・料金）**

  * **楽天トラベル Webサービス**：**VacantHotelSearch**（空室・料金）、**SimpleHotelSearch**（施設情報）、地区コードAPIなど。([Rakuten Web Service][6])
* **飲食（検索・空席有無）**

  * **ぐるなびAPI**：**日時・人数で“ネット予約できる空席あり”店舗を検索**、**直近90日**の空席返却。([ぐるなびマーケティングソリューション][7])
* **駐車場**

  * **NAVITIME 駐車場検索**：緯度経度/住所コードで検索、**満空情報**や**車幅・重量**など条件で絞込（専用データ契約が必要）。スポット詳細では**満空**フィールドを返却。([Navitime API SDK][8])
* **天気**

  * **Open‑Meteo**：APIキー不要。`/v1/forecast`で7–16日予報、**Geocoding API**で地名→座標。**JMA（気象庁）モデル最適化**も選択可。([Open Meteo][9])
* **カレンダー**

  * **Google Calendar API**：**FreeBusy**で空き時間取得、**events.insert**で行程を登録。([Google for Developers][2])
* **電話AI（API予約不可時の代替）**

  * **Twilio Programmable Voice**：**API発信**→**TwiML `<Stream>`**でWebSocketに**生音声ストリーミング**（Media Streams）。通話の**録音・同意**は法令順守が必要。([Twilio][1])
* **レシートOCR（割り勘）**

  * **Azure AI Document Intelligence**：**prebuilt-receipt**で**店舗名/日付/合計/明細**など抽出（SDK/REST、無料枠あり）。([Microsoft Learn][10])

---

## 3) 機能要件（詳細）

### 3.1 計画開始（嗜好 → 候補提示）

* キーワード・雰囲気（海/温泉/自然/夜景/グルメ…）から**スポット候補**を提示（Google Places等）。
* 候補地ごとに**移動手段別の所要/概算費用**を提示（NAVITIME/駅すぱあと/Distance Matrix）。([Navitime API SDK][3])
* 天気（Open‑Meteo）・混雑（到着時刻）を加味した**最適候補ランキング**。([Open Meteo][9])

### 3.2 日程・長さの決定（空き自動照合）

* ユーザーの**希望期間/長さ**を入力 → **FreeBusy**で空きブロック抽出 → 候補日を提案（例：1泊2日なら**空き48h**以上の連続枠）。([Google for Developers][2])
* 決定後、**仮行程**をカレンダーに仮登録（件名先頭に`[HOLD]`等）。([Google for Developers][11])

### 3.3 交通手段の比較・確定

* **公共交通**：所要/乗換回数/歩行距離/料金を並べ、**出発時刻のずらし**も提示（NAVITIME/駅すぱあと）。([Navitime API SDK][3])
* **自動車**：Distance Matrixで所要（渋滞考慮）・距離、休憩案内。([Google for Developers][5])
* **確定**：選択肢を**1クリックでカレンダー反映**（出発/到着の時間ブロック）。

### 3.4 宿の検索・確定

* **楽天トラベル**で目的地近辺の**空室/料金プラン**検索（VacantHotelSearch）。宿の**詳細/レビューURL**も併せて提示。([Rakuten Web Service][6])
* **予約**：API連携が不要・未契約の場合、**公式ページへのディープリンク** or **電話AIで予約**（希望条件を自動読み上げ・折衝）。([Twilio][1])

### 3.5 レストラン/体験の予約

* **ぐるなびAPI**で**日時/人数で空席あり店舗**を提示（90日先まで）。([ぐるなびマーケティングソリューション][7])
* APIで予約確定できない場合、**電話AI**で予約（人数/コース/アレルギー/領収書宛名/請求書可否をスクリプト化）。([Twilio][12])

### 3.6 駐車場 or 乗換詳細の最終詰め

* **車**：目的地周辺の**駐車場検索**、**満空**・**車両サイズ制限**・料金・営業時間を考慮（NAVITIME）。([Navitime API SDK][8])
* **公共交通**：**乗換詳細**（ホーム・番線・余裕時間）を行程に反映（NAVITIME/駅すぱあと）。([駅データ・経路検索の「駅すぱあと API（旧：駅すぱあとWebサービス）」][13])

### 3.7 行程の確定・共有

* すべての予約番号・URL・連絡先を**Googleカレンダー**へ自動登録（移動/観光/食事/宿のブロック化）。([Google for Developers][11])

### 3.8 割り勘（経費精算）

* レシート画像/PDFをアップ → **Azure prebuilt-receipt**で**店舗名/日付/品目/合計**を抽出 → **参加者比率**を反映して**清算表**を生成（CSV/PDF）。([Microsoft Learn][10])

---

## 4) 非機能要件

* **可用性**：外部API障害時は**キャッシュ**・**代替経路**・**電話予約**にフォールバック。
* **性能**：API呼び出しは**並列化**、Places/宿/ルート結果は**短期キャッシュ（TTL）**。
* **セキュリティ/法令**：通話**録音/要同意**、個人情報は最小収集、保存は**暗号化**。Twilioの日本向けガイドラインと録音の法的考慮に従う。([Twilio][14])
* **コスト**：NAVITIME/駅すぱあとは法人契約、楽天は無料枠、Twilioは従量、OCRは月無料枠あり。([api-info.ekispert.com][4])

---

## 5) アーキテクチャ（Mastraベース）

* **Agent**：`travelAgent`（日本語デフォルト）。
* **Tools**（主な入出力）

  1. `calendarTool`：FreeBusy照会・events.insert（期間・タイムゾーン・タイトル）。([Google for Developers][2])
  2. `routeTool`：NAVITIME/駅すぱあとの所要/料金、Google Distance Matrix（渋滞）。([Navitime API SDK][3])
  3. `hotelTool`：楽天トラベル**空室/料金**。([Rakuten Web Service][6])
  4. `diningTool`：ぐるなび**空席あり**検索。([ぐるなびマーケティングソリューション][7])
  5. `parkingTool`：NAVITIME**駐車場**（満空/サイズ制限/料金）。([Navitime API SDK][8])
  6. `weatherTool`：Open‑Meteo（JMAモデル）。([Open Meteo][15])
  7. `telReservationTool`：Twilio発信＋Media Streams（AIボイスボット）。([Twilio][1])
  8. `receiptOcrTool`：Azure Document Intelligence **receipt**。([Microsoft Learn][10])
* **ストレージ**：LibSQL/SQLite（計画ドラフト・台帳）＋Object Storage（領収書）。
* **記録**：通話ログ/要点（合意事項、日時、人数、金額、注意点）。

---

## 6) データモデル（概念スキーマ）

* **Trip**

  * `id`, `title`, `purpose`, `durationDays`, `participants[]`, `budgetRange`
  * `segments[]: Transport | Activity | Dining | Lodging | Parking`
  * `status: draft|confirmed` / `calendarEventIds[]`
* **TransportSegment**

  * `mode: car|train|bus|flight`, `origin`, `destination`, `departAt`, `arriveAt`, `fare`, `provider`, `notes`
* **Lodging**

  * `hotelId`, `name`, `checkIn`, `checkOut`, `price`, `planUrl`, `reservation: api|phone`, `reservationId|callRecordingUrl`
* **Dining/Activity**

  * `placeId`, `name`, `start`, `end`, `reservation: api|phone`, `partySize`, `notes`
* **Parking**

  * `lotId`, `name`, `capacity`, `realtimeVacancy`, `heightLimit`, `rate`, `walkMinutes`
* **Expense**

  * `payer`, `amount`, `currency`, `items[]`, `receipts[]`, `split: equal|ratio`, `participants[]`, `settlement[]`

---

## 7) 会話フロー（ステート機械）

1. **S0**：挨拶＋ゴール確認（目的/同伴者/予算/移動手段の希望）。
2. **S1**：行き先**未定なら嗜好収集**→候補提示。**決定済ならスキップ**。
3. **S2**：**長さ**（日帰り/1泊…）→**候補日**（FreeBusyで空き）→天気で順位付け。([Google for Developers][2])
4. **S3**：**交通**比較（所要/料金/快適さ）。([Navitime API SDK][3])
5. **S4**：**宿**（エリア/予算/風呂/朝食等）→空室/料金提示→確定（API or 電話）。([Rakuten Web Service][6])
6. **S5**：**食事/体験**（予約枠提示→確定：API or 電話）。([ぐるなびマーケティングソリューション][7])
7. **S6**：**車なら駐車場**（満空/制限/料金）、電車なら**乗換詳細**。([Navitime API SDK][8])
8. **S7**：**行程確定→カレンダー登録**（連絡先/予約番号/URL記載）。([Google for Developers][11])
9. **S8**：**割り勘**：レシートOCR→台帳更新→清算サマリ。([Microsoft Learn][10])

---

## 8) 電話AI予約の詳細設計（API非対応時のフォールバック）

* **発信**：サーバから**Twilio Voice API**で対象店舗/施設へ発信。([Twilio][1])
* **リアルタイム理解**：**TwiML `<Stream>` + Media Streams**で通話音声をWebSocketへ分岐→ASR（任意：OpenAI/Deepgram/Google）→自然言語理解→**動的スクリプト**で応答。([Twilio][16])
* **スクリプト例**：

  * 「○月○日 ○時～、人数○名、アレルギー××、コース/席、領収書宛名、請求書払い可否」
  * 代替候補（±30分、別日）を自動提示。
* **同意と法令**：録音・要点記録の**事前告知**と同意取得。**日本向けガイドライン**と録音の法的注意に従う。([Twilio][14])
* **失敗ハンドリング**：自動予約失敗→**SMSで確認テンプレ**送付 or **人手介入**にエスカレーション。

---

## 9) エラーハンドリング／フォールバック設計

* **API障害**：NAVITIME→駅すぱあと、ぐるなび→電話、楽天→別OTAリンク。([api-info.ekispert.com][4])
* **空室/満席**：同一エリア±1駅/±15分で再探索。
* **渋滞**：`departure_time`を前倒し案内、代替ルート再計算。([Google for Developers][5])
* **OCR不確か**：信頼度しきい値未満はユーザー確認を促す（再撮影 or 手入力）。

---

## 10) 実装手順（PoC→MVP）

### フェーズA：基盤

1. **秘密情報**：`.env`（Google API、楽天`applicationId`、NAVITIME/駅すぱあと契約、Twilio、Azure Doc Intelligence）。
2. **Mastra**：`travelAgent`作成（system promptに日本語ガイドライン）。
3. **DB**：LibSQL/SQLiteに `trips`, `segments`, `expenses`, `receipts` テーブル。

### フェーズB：コア機能

1. **Calendarツール**：`freebusy.query`で空き取得 → `events.insert`で行程登録。([Google for Developers][2])
2. **Routeツール**：NAVITIME トータルナビ/車/徒歩 + Distance Matrix（渋滞付）。([Navitime API SDK][3])
3. **Hotelツール**：楽天**VacantHotelSearch**→候補3件（最安/高評価/立地）。([Rakuten Web Service][6])
4. **Diningツール**：ぐるなび **空席あり**検索→候補3件→予約ページURLも併記。([ぐるなびマーケティングソリューション][7])
5. **Parkingツール**：NAVITIME**駐車場検索**（満空/高さ/車幅）。([Navitime API SDK][8])
6. **Weatherツール**：Open‑Meteo（JMAモデル）で候補日の天候要約。([Open Meteo][15])

### フェーズC：電話AI予約

1. **Twilio発信API**でボイスボット起動（Node/ExpressのWebhook）。([Twilio][17])
2. **TwiML `<Start><Stream>`**で音声をWSへフォーク→ASR→NLU→TTS応答。([Twilio][16])
3. **要点抽出**：日時/人数/金額/担当者名/予約番号を**構造化**して保存、行程に反映。
4. **法令対応**：録音の**告知と同意**の台本を**最初に再生**。([Twilio Help Center][18])

### フェーズD：割り勘

1. **Receipt OCR**：Azureの**prebuilt-receipt**で明細抽出→台帳に入れる。([Microsoft Learn][10])
2. **配分**：等分/比率/除外項目に対応、**最終清算CSV/PDF**を生成。

---

## 11) 画面/プロンプト設計（抜粋）

* **起点プロンプト**：

  * 「旅の目的（自然/温泉/グルメ…）・同行者・予算・移動手段の希望は？」
  * 「日帰り/1泊/2泊？　今月～来月の都合はカレンダーから拾います」
* **提案テンプレ**：候補地×3、各**移動/所要/参考費用/天気傾向**、宿×3、食事×3。
* **電話予約台本（自動音声）**：冒頭で**録音・目的**の告知→条件確認→代替提案→**予約番号復唱**。

---

## 12) 制約・注意

* **ぐるなび**等は**空席・予約可能店の検索**まで（**最終確定はサイト遷移や電話**が現実的）。([ぐるなびマーケティングソリューション][7])
* **NAVITIME駐車場**は**専用データ契約**が必要（料金の安い順の表示は**禁止事項**に注意）。([Navitime API SDK][8])
* **通話録音**は**同意必須**。スクリプトで必ず周知し、拒否時は録音なしで続行または中止。([Twilio Help Center][18])

---

## 13) 次アクション（着手順）

1. **APIキー取得**（Google / 楽天 / NAVITIME or 駅すぱあと / Twilio / Azure）。
2. **Mastraツール雛形**を作成（Calendar/Route/Hotel/Dining/Parking/Weather）。
3. **FreeBusy→日程候補**→**楽天空室/ぐるなび空席**→**Distance Matrix所要**の**一連デモ**を先に完成。([Google for Developers][2])
4. **電話AI**：Twilio発信＋Media Streamsで**通し動作**（「予約の受付→要点保存→カレンダー登録」）。([Twilio][1])
5. **OCR割り勘**：アップロード→抽出→台帳→清算CSVの流れを実装。([Microsoft Learn][10])

---

### 補足：なぜこの構成が日本で強いか

* **ルート/乗換/運賃**はNAVITIME・駅すぱあとが**国内データに強い**。([Navitime API SDK][3])
* **宿**は楽天トラベルの**空室/料金API**で**比較の自動化**ができる。([Rakuten Web Service][6])
* **飲食**はぐるなびの**空席返却**で**当日や直前**の席状況を拾える。確定は**電話AI**が穴を埋める。([ぐるなびマーケティングソリューション][7])
* **駐車場**はNAVITIMEの**満空/制限**が扱えるため**車旅**にも対応。([Navitime API SDK][8])

---

必要であれば、この設計をそのまま**MastraのAgent/Tools定義（Zodスキーマ）**に落とし込んだ**TypeScript雛形**を作って渡すよ。どのAPIセットから実装を始める？（おすすめは **Calendar→Route→Hotel→Dining→Tel予約→OCR** の順。）

[1]: https://www.twilio.com/docs/voice/tutorials/how-to-make-outbound-phone-calls?utm_source=chatgpt.com "Make Outbound Phone Calls"
[2]: https://developers.google.com/workspace/calendar/api/v3/reference/freebusy/query?utm_source=chatgpt.com "Freebusy: query | Google Calendar"
[3]: https://api-sdk.navitime.co.jp/api/specs/api_guide/route_index.html?utm_source=chatgpt.com "【ルート検索API】 - NAVITIME API 2.0 仕様書"
[4]: https://api-info.ekispert.com/?utm_source=chatgpt.com "駅すぱあとWebサービス） | 乗換案内・交通費計算のAPI"
[5]: https://developers.google.com/maps/documentation/distance-matrix/distance-matrix?utm_source=chatgpt.com "Distance Matrix API request and response"
[6]: https://webservice.rakuten.co.jp/documentation/vacant-hotel-search?utm_source=chatgpt.com "楽天トラベル空室検索API(version:2017-04-26) | API一覧"
[7]: https://solution.gnavi.co.jp/service/gnavi_api/?utm_source=chatgpt.com "ぐるなびAPI"
[8]: https://api-sdk.navitime.co.jp/api/specs/api_guide/parking.html?utm_source=chatgpt.com "駐車場検索 - NAVITIME API 2.0 仕様書"
[9]: https://open-meteo.com/en/docs?utm_source=chatgpt.com "Weather Forecast API"
[10]: https://learn.microsoft.com/en-us/azure/ai-services/document-intelligence/prebuilt/receipt?view=doc-intel-4.0.0&utm_source=chatgpt.com "Receipt data extraction - Document Intelligence - Azure AI ..."
[11]: https://developers.google.com/workspace/calendar/api/guides/create-events?utm_source=chatgpt.com "Create events | Google Calendar"
[12]: https://www.twilio.com/docs/voice/media-streams?utm_source=chatgpt.com "Media Streams Overview"
[13]: https://docs.ekispert.com/v1/api/?utm_source=chatgpt.com "API概要 - 駅すぱあと API"
[14]: https://www.twilio.com/en-us/guidelines/jp/voice?utm_source=chatgpt.com "Japan: Voice Guidelines"
[15]: https://open-meteo.com/en/docs/jma-api?utm_source=chatgpt.com "JMA API"
[16]: https://www.twilio.com/docs/voice/twiml/stream?utm_source=chatgpt.com "TwiML™️ Voice: <Stream>"
[17]: https://www.twilio.com/docs/voice/quickstart/server?utm_source=chatgpt.com "Server-side quickstart for Programmable Voice"
[18]: https://help.twilio.com/articles/360011522553-Legal-Considerations-with-Recording-Voice-and-Video-Communications?utm_source=chatgpt.com "Legal Considerations with Recording Voice and Video ..."
