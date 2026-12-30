# AI HQ 楼层

在仓库根目录运行以下命令。Blender 5.3.1 使用工厂设置导出 GLB。脚本沿用一期人物和座椅的建模函数，保留人体关节，通过父节点和材质合并静态部件。

```sh
blender --background --factory-startup --python-exit-code 1 --python floor-src/build.py
npm --prefix floor-src install
npm --prefix floor-src run build
cd access-server
npm ci
node test-ai-hq.mjs
```

- 同一提交发布 private-ui 的两个入口、引擎与 ai-hq-assets/hq-office.glb，后续更新 ASSET_COMMIT 并重建启动包。独立域名使用部署目录中的 Worker，切勿用仓库副本替换登录代码。
- 沿用 GET /api/ai-hq/state。PUT /api/ai-hq/sync 的 daily.tasks[] 可增加数字 progress（0 至 100）和字符串 output（最多 800 字符），保留 employee_id、current_task、status、updated_at。旧上报格式兼容。eggy 对应 muse。
- 前台约 30 秒刷新。只对实际任务状态播放工作动画，耗尽优先。样例不作为工作状态。进度缺失时不推算百分比。监控墙与显示器复用纹理，任务文字过长时可点员工详情。屏幕仅展示同步摘要。
- 屏幕和键盘朝 +Z，摄像机默认由 +Z 看向 -Z。Station_ 后缀与员工 ID 相同，自定义员工沿用 Codex 骨架。Envelope 在俯瞰时隐藏。调整模型尺寸时检查 stage.mjs 中屏幕平面、巡视碰撞与镜头距离。
- 回归检查包括默认站立巡视、靠近不切屏、点击模型、监控墙选屏、Esc 返回、拖动及移动端方向键。旧入口与独立 App 共享 LouieAiHq3D.mount。

## 另一台电脑上预览

在仓库根目录执行 `node floor-src/preview.mjs`，浏览器打开 http://127.0.0.1:41738/ 。本机预览仅展示占位数据，不连生产账号。默认从站立视角进入，走近不能自动切屏。只有点员工、名字、显示器或监控墙分屏才进入特写。H 隐藏菜单，Esc 返回。测试时保留手动更新额度和定时轮询。

## 工位监控

独立应用中的「工位监控」按员工展示 3D 视角，点击工位打开屏幕及员工详情，点击全景进入原监控墙。所有视角共享一个 WebGL 渲染器，打开时轮流绘制，关闭后恢复主视角。预览服务器没有 Service Worker，独立应用在本地预览地址跳过注册。

状态依据 `/api/ai-hq/state` 返回的 `daily.tasks`。仅统计最近 2 小时内上报的 `working` 和 `orchestrating`，时间取任务的 `updated_at`，缺失时使用日报时间。有效期内的额度耗尽优先。缺报、时间无效、样例、已派单未确认、同步失败或上报过期均不计入工作人数。状态反映最近一次上报，无法验证设备进程或实时桌面活动。

员工详情单独列出 `daily.history` 中最近 7 条匹配的往期记录，保留原上报日期、进度和产出。没有历史记录时隐藏此项。

## 房间与路线

从开放区沿主通道朝 LOUIE 墙行走，左转进入会议室，右转进入总裁室。也可以点击上方导航或玻璃门上方的门牌。总裁室有办公桌视角，点桌面屏或会议室大屏进入工位监控。点监控墙上的分屏进入员工特写，Esc 返回原站立位置。

`plan.mjs` 维护角色半径、家具轮廓和房间视角。碰撞坐标与 `build.py` 中的 x、z 对齐。调整入口或家具后执行 `node floor-src/test-plan.mjs`，再用浏览器检查实际门洞、触屏进出、桌面屏和监控墙的遮挡。

## 总裁室座椅

走到总裁椅一米内（也可在总裁室选择“更多 → 到桌旁”），才会出现“坐下”。点击椅子也需要在这个范围内。坐姿保留拖动环顾和监控入口，禁用平移。点击“起身”或按 Esc 返回桌边。关闭工位监控后应保留坐姿，使用上方房间导航后应恢复站立。桌椅碰撞体仍参与步行检测。

白色饰面来自 build.py 的 palette，灯带和室内灯光在 interior.mjs 和 stage.mjs 中设置。更改后需同步提交导出的 GLB 和浏览器脚本。
