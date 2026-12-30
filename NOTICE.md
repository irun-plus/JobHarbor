# JobHarbor

本作品基于 [czc6666/czc-good-job](https://github.com/czc6666/czc-good-job/tree/e07bf4cb663d9531864ca22eb6195b77e064c3b5) 二次开发。上游 MIT 许可证全文保留于 LICENSE。

- core.py 沿用上游 evaluateJobMatch 及其关键词匹配逻辑，改为使用每份求职档案的参数。
- extension/popup.js 参考 web_script.js 的职位、聊天和附件选择器，改为用户主动操作。没有继承自动群发流程。
- 界面、桌面入口、SQLite、收集接口、简历提取、导出和测试为本版新增。

本项目与 BOSS 直聘无隶属关系。第三方名称仅用于说明兼容性。
