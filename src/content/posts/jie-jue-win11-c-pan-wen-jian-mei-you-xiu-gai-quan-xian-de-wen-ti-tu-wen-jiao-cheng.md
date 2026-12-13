---
id: "jie-jue-win11-c-pan-wen-jian-mei-you-xiu-gai-quan-xian-de-wen-ti-tu-wen-jiao-cheng"
title: "解决 Win11 C 盘文件没有修改权限的问题（图文教程）"
date: "2024-05-26"
excerpt: "前言 这个应该很多人都遇到过，就是提示文件夹没有修改权限。明明登录的是管理员账户，改个配置文件还是保存不了。我之前修改 MySQL 配置文件，或者修改 C 盘下面应用的配置，都得另存为然后覆盖。甚至之前帮别人搭环境的时候，Java 程序连 D 盘都写不进去数据。 解决步骤 首先进入「设置 → 账户」"
category: "教程"
tags: ["Windows","文件权限"]
draft: false
---

## 前言

这个应该很多人都遇到过，就是提示文件夹没有修改权限。明明登录的是管理员账户，改个配置文件还是保存不了。我之前修改 MySQL 配置文件，或者修改 C 盘下面应用的配置，都得另存为然后覆盖。甚至之前帮别人搭环境的时候，Java 程序连 D 盘都写不进去数据。

## 解决步骤

首先进入「设置 → 账户」，看一下当前登录的账户类型。管理员账户平时打开的程序也不一定有管理员权限。

我当时先在 `C:\Windows` 下面找到了资源管理器 `explorer.exe`，想着右键以管理员身份运行就好了。

![Windows 目录下的资源管理器 explorer.exe](/images/posts/jie-jue-win11-c-pan-wen-jian-mei-you-xiu-gai-quan-xian-de-wen-ti-tu-wen-jiao-cheng/explorer.png)

这里有个容易搞混的地方。[从资源管理器打开文件](https://learn.microsoft.com/zh-cn/windows/security/application-security/application-control/user-account-control/how-it-works)，不能保证编辑器也拿到了管理员权限。改 MySQL 配置这种偶尔才需要操作一次的文件，直接让编辑器以管理员身份运行就行。

1. 先给要修改的配置文件留一份备份。
2. 在开始菜单找到记事本，右键选择「以管理员身份运行」。
3. 从记事本的「文件 → 打开」选择配置文件。如果看不到 `.ini` 文件，把文件类型切换成「所有文件」。
4. 修改、保存，关闭这个管理员窗口，再打开文件确认修改已经生效。

如果是 Java 程序要经常写数据，先看它实际往哪个文件夹写、用的是哪个账户。可以给它单独建一个数据目录，右键「属性 → 安全 → 编辑」，只给运行程序的账户授予所需的权限，再点「应用 → 确定」。

别为了改一个文件，就给整个 C 盘、Windows 目录或所有用户放开写权限。像 TrustedInstaller 管理的系统文件，也别随便去改它的权限。[微软文档](https://learn.microsoft.com/zh-cn/windows/security/identity-protection/access-control/access-control)里有关于文件、目录和权限继承的说明。

PS：之前写过一篇关于[右键打开文件和文件夹的快捷方式](/posts/win10you-jian-da-kai-wen-jian-jia-kuai-jie-fang-shi-de-she-zhi/)的博客。
