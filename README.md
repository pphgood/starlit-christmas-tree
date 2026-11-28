# 星穹圣诞工坊 · Celestial Noël Atelier

一封可以在浏览器里亲手拆开的 3D 圣诞贺卡。32,000 颗粒子在极光下聚成圣诞树，也能散成旋转星河、跳动的爱心和 2026 星阵。写好祝福、打开火漆信封，就能看到立体纸雕贺卡展开。

![极光下的粒子圣诞树与环绕代码光带](docs/images/christmas-tree.png)

## 能玩什么

| 玩法 | 体验 |
| --- | --- |
| 粒子变形 | 在圣诞树、星河、心形和 2026 星阵之间切换。拖动场景可旋转视角。 |
| 极光换装 | 在鎏金星穹、极光冰晶、红绒圣夜和樱雪星愿之间切换，配色沿粒子波纹逐步过渡。 |
| 火漆信封与 3D 贺卡 | 看火漆印章打开、贺卡滑出并翻页。可以自定义收件人、祝福语和署名。 |
| 星灯、烟花与八音盒 | 写一句心愿并放飞星灯，点燃粒子烟花，或打开浏览器实时合成的八音盒。 |
| 手势与自动演示 | 可选用摄像头切换形态和主题，也可以点击「大片演示」观看约 27 秒的自动演出。 |

![展开后的立体纸雕贺卡和内页祝福](docs/images/christmas-card.jpg)

## 本地运行

准备 Node.js 22 或 24 和支持 WebGL 2 的浏览器，推荐使用 Chrome 或 Edge。

```bash
git clone https://github.com/pphgood/starlit-christmas-tree.git
cd starlit-christmas-tree
npm ci
npm run dev
```

浏览器打开 [http://127.0.0.1:5178](http://127.0.0.1:5178)。点「定制祝福」，填写收件人、祝福语和署名，保存后点「展开3D立体贺卡」查看。先填好星灯文字，再点「放飞星灯」即可把它带入场景。

| 快捷键 | 操作 |
| --- | --- |
| `H` | 隐藏或恢复界面元素 |
| `C` | 显示或隐藏已开启的手势摄像头小窗 |

运行 `npm run build` 将网页构建到 `dist/`，运行 `npm run preview` 预览构建产物。

### 用手势操控

点「AI手势」并授权摄像头。识别使用随项目提供的 MediaPipe Hands 模型，在浏览器本地处理画面。使用 `localhost`、`127.0.0.1` 或 HTTPS 页面开启摄像头。

| 手势 | 操作 |
| --- | --- |
| 握拳 | 聚成圣诞树 |
| 张开五指 | 切换到旋转星河 |
| 收起拇指、伸出四指 | 展开或收起 3D 贺卡 |
| 两指比耶 | 切换到星尘爱心 |
| 伸出食指、中指和无名指 | 切换主题并放飞星灯 |
| 移动手掌 | 调整视角 |

通过 `C` 隐藏小窗后手势仍会运行，再点一次「AI手势」即可关闭摄像头。

## 导出视频

普通网页体验使用内置八音盒。导出带配乐的 MP4 需要 Python 3、FFmpeg 和 Chromium。下面的命令在 Windows 上使用项目附带的渲染脚本。若浏览器不在脚本默认路径，运行前可在 PowerShell 中用 `$env:CHROME_PATH = 'C:\路径\chrome.exe'` 指定 Chromium 或 Chrome。

```bash
npm run build
python scripts/generate-bgm.py
npm run render:video
npm run render:video -- --landscape
```

默认输出为 1080×1920 竖屏，添加 `--landscape` 输出 1920×1080 横屏，均为 30 fps。成品保存在 `output/`。可用 `npm run render:video -- --preview` 只生成预览帧。

`scripts/render-promo-with-demo.mjs` 用于将动画与实机录屏拼接。使用时，在项目根目录放入你有权使用的 `oCam 6.mp4` 和 `背景音乐.mp3`，按素材长度调整脚本里的剪辑时间或 `DEMO_START`、`DEMO_END` 环境变量。

## 技术与许可

- **Three.js / WebGL** 渲染粒子、纸雕贺卡、烟花和后期光效。**Vite** 负责开发与构建。
- **MediaPipe Hands** 用于手部关键点识别。随仓库分发的模型和运行文件遵循 [Apache-2.0](public/mediapipe/hands/LICENSE)。
- **Web Audio API** 合成网页八音盒和交互音效。**Playwright + FFmpeg** 用于逐帧导出视频。
- 项目源码采用 [MIT 许可证](LICENSE)。抖音二维码用于作者账号展示。

## 到抖音看实机效果

具体使用效果可以查看我的抖音账号 **61分钟**（抖音号 **27815544118**）。打开抖音扫一扫下方二维码即可找到我。

<img src="docs/images/douyin-qrcode.jpg" width="300" alt="抖音账号 61分钟（抖音号 27815544118）的二维码">
