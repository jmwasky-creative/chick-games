'use strict';
// 说明：本机 Node v26 在 `node --test <目录>` 时会把目录当作模块入口加载，
// 而不是自动 discover 目录下的 *.test.js。这里显式 require 三个测试文件，
// 让计划中约定的命令 `node --test chick-bee/test/` 能跑完整套测试。
require('./levels.test.js');
require('./core.test.js');
require('./render.test.js');
