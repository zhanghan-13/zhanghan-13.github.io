---
id: "es-8.11.1-windows-an-zhuang-yu-kibana-ik-ji-cheng-zhi-nan"
title: "ES 8.11.1 Windows 安装与 Kibana、IK 集成指南"
date: "2024-05-20"
excerpt: "听说 ES 8 以后语法改很大，看的鱼皮和黑马的课都说学 7.x 就行了，但是我的 Spring Boot 项目用的 3.2.4，我还想用 Spring Data 提供的那个客户端（虽然现在都用 high-level 那个），各种引包排包也没解决用 springboot-starter 的问题，一番"
category: "后端"
tags: ["Elasticsearch","Kibana","Windows","IK"]
draft: false
---

听说 ES 8 以后语法改很大，看的鱼皮和黑马的课都说学 7.x 就行了，但是我的 Spring Boot 项目用的 3.2.4，我还想用 Spring Data 提供的那个客户端（虽然现在都用 high-level 那个），各种引包排包也没解决用 springboot-starter 的问题，一番权衡之下，还是决定直接上 8 了。反正有关语法问题大不了重新学或者 GPT-4o 一把梭了。照现在升级的架势，企业全面迁移到 Spring Boot 3 系列的技术栈是大势所趋。

这里记录一下我在 Windows 上安装 Elasticsearch 8.11.1、接入 Kibana 和配置 IK 分词器的过程。

- 版本对照表：[Versions :: Spring Data Elasticsearch](https://docs.spring.io/spring-data/elasticsearch/reference/elasticsearch/versions.html)
- [ES 和 Kibana 历史版本下载](https://www.elastic.co/cn/downloads/past-releases)

安装前一定要看看 [IK 分词器](https://github.com/infinilabs/analysis-ik/releases)支不支持这个版本。

## 访问 ES

安装包解压完以后，进入 `bin` 目录，双击 `elasticsearch.bat` 启动。我的 Windows 控制台出现了一堆乱码，在 `config/jvm.options` 里面加了一个参数 `-Dfile.encoding=GBK`。这个跟终端编码有关，显示正常的就不用改了。

第一次启动时注意保存控制台输出的 `elastic` 密码和 Kibana 注册令牌。要手动重设 `elastic` 密码，可以在 ES 安装目录下运行下面的命令，按提示输入你想要设置的密码。

```powershell
.\bin\elasticsearch-reset-password.bat --username elastic -i
```

访问 `https://localhost:9200`。用默认的 HTTPS 配置，可以在安装目录下用生成的 CA 证书验证连接，按提示输入密码。看到返回的集群信息和版本号，就说明 ES 已经启动了。

```powershell
curl.exe --cacert .\config\certs\http_ca.crt -u elastic https://localhost:9200
```

## 访问 Kibana

双击 `bin/kibana.bat` 启动，打开控制台给出的地址，按提示粘贴 ES 首次启动时生成的注册令牌。令牌有效期是 30 分钟，过期了可以按 [Elastic 8.11 的说明](https://www.elastic.co/guide/en/elasticsearch/reference/8.11/configuring-stack-security.html)重新生成。

我当时还在本机试过关闭认证，在 `config/kibana.yml` 里直接指定 `elasticsearch.hosts`。下面两张图是当时的本地实验配置。按上面的默认安全配置连接时，保留 HTTPS 和认证就行，不用照着这两张图改。

![当时单机试验的 Elasticsearch 配置，关闭了认证](/images/posts/es-8.11.1-windows-an-zhuang-yu-kibana-ik-ji-cheng-zhi-nan/local-experiment.png)

![单机试验中 Kibana 连接本机 HTTP 服务的地址](/images/posts/es-8.11.1-windows-an-zhuang-yu-kibana-ik-ji-cheng-zhi-nan/local-kibana.png)

## 配置 IK 分词器

IK 是一个中文分词器。把对应版本的插件解压到 ES 的 `plugins` 目录下，单独放一个子目录。还有一些好玩的配置，找到 [IK 的配置文件](https://github.com/infinilabs/analysis-ik) `IKAnalyzer.cfg.xml`，可以配置自己的扩展词和停用词。

![IK 配置中的扩展词典 my_ext.dic 和停用词典 my_stop.dic](/images/posts/es-8.11.1-windows-an-zhuang-yu-kibana-ik-ji-cheng-zhi-nan/dictionary-config.png)

`my_ext.dic` 按照下面的格式配置就可以了，一行一个词，改好后重启 ES。

![my_ext.dic 自定义词典示例，一行一个词](/images/posts/es-8.11.1-windows-an-zhuang-yu-kibana-ik-ji-cheng-zhi-nan/custom-words.png)
