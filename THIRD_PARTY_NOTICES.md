# 第三方元件與模型

輕繪本身不含任何外部設計素材。以下開源元件與 AI 模型皆為可商用授權。

## 內建程式庫（vendor/）

| 元件 | 版本 | 授權 | 授權全文 |
|---|---|---|---|
| ONNX Runtime Web | 1.31.1 | MIT | vendor/licenses/onnxruntime-web-LICENSE.txt |
| qrcode-generator | 2.0.4 | MIT | vendor/licenses/qrcode-generator-LICENSE.txt |
| heic2any | 0.0.4 | MIT | vendor/licenses/heic2any-LICENSE.txt |
| Lucide 圖示 | 1.95.0 | ISC | vendor/licenses/lucide-LICENSE.txt |

## AI 模型（第一次使用時從 Hugging Face 下載，存在瀏覽器快取）

| 功能 | 模型 | 來源 | 授權 |
|---|---|---|---|
| 去背（小） | ISNet general（int8 量化） | huggingface.co/xrds/isnet-general-onnx-int8（原始：imgly/isnet-general-onnx） | MIT |
| 去背（大） | BiRefNet lite | huggingface.co/onnx-community/BiRefNet_lite-ONNX | MIT |
| 魔法橡皮擦／補背景 | MI-GAN | huggingface.co/andraniksargsyan/migan（Picsart AI Research） | MIT |
| 魔法抓取 | SlimSAM（SAM 精簡版） | huggingface.co/Xenova/slimsam-77-uniform | Apache-2.0 |
| 抓取文字 | PP-OCRv5（偵測＋辨識＋字典） | huggingface.co/webnn/PP-OCRv5-ONNX（原始：PaddlePaddle/PaddleOCR） | Apache-2.0 |
