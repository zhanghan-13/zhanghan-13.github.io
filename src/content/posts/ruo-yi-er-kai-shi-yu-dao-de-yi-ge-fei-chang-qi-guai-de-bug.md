---
id: "ruo-yi-er-kai-shi-yu-dao-de-yi-ge-fei-chang-qi-guai-de-bug"
title: "若依二开时遇到的一个非常奇怪的 BUG"
date: "2024-05-29"
excerpt: "与其说是若依的，不如说更像是 Vue 的。 当直接将response.data赋值给form.value的时候，后面修改form.value的属性值不生效了，不但不生效，它还从null换成了undefined，太奇怪了，form.value.roleIds却有值，按道理如果赋值的是一个对象，就算丢失"
category: "前端"
tags: ["若依","Vue 3"]
draft: false
---

与其说是若依的，不如说更像是 Vue 的。

当直接将`response.data`赋值给`form.value`的时候，后面修改`form.value`的属性值不生效了，不但不生效，它还从`null`换成了`undefined`，太奇怪了，`form.value.roleIds`却有值，按道理如果赋值的是一个对象，就算丢失响应性后面的属性也应该能修改啊。这 Vue 好久没写了真搞不明白，直接解构`response.data`也没解决，后来改了一下后端代码让他在data里面也返回一份才勉强解决。

```js
/** 修改按钮操作 */
function handleUpdate(row) {
  reset();
  const userId = row.userId || ids.value;
  getUser(userId).then((response) => {
    form.value = { ...response.data, roleIds: response.data.roleIds[0] };
    postOptions.value = response.data.posts;
    roleOptions.value = response.data.roles;
    form.value.roleIds = response.roleIds[0];
    console.log(form.value.roleIds);
    open.value = true;
    title.value = "修改用户";
    form.value.password = "";
    console.log(form.value);
  });
}
```

ps:吐槽一下：若依代码写的真的没有国内开源项目老大的风范，上次提了个pr也没后续，项目完全没人维护了基本上，可能胜在发的早。
