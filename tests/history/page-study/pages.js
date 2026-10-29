// all pages: 25 test pages (frozen) and 5 practice pages
"use strict";
const d = require("./pages-d");
module.exports = {
  test: [...require("./pages-a"), ...require("./pages-b"), ...require("./pages-c"), ...d.test], dev: d.dev,
  // long pages (part 2 of the test)
  long: [...require("./pages-long-a"), ...require("./pages-long-b")]
};
