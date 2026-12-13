---
id: "spring-boot-3-ji-cheng-knife4j-4.1.3-yu-dao-de-wen-dang-qing-qiu-yi-chang-wen-ti"
title: "Spring Boot 3 集成 Knife4j 4.1.3 遇到的文档请求异常问题"
date: "2023-12-11"
excerpt: "Spring Boot 3 集成 Knife4j 4.1.3，打开文档页面就提示「Knife4j 文档请求异常」。 其实看控制台报错和网络请求就能看出来。请求都正常，控制台说 JSON 解析不了，再看 /v3/api-docs，这里返回的是一长串 Base64 数据。 我这里用的是网上的配置，把自定"
category: "后端"
tags: ["Spring Boot","Knife4j","Swagger"]
draft: false
---

Spring Boot 3 集成 Knife4j 4.1.3，打开文档页面就提示「Knife4j 文档请求异常」。

![Knife4j 文档请求异常，控制台提示返回值无法解析成 JSON](/images/posts/spring-boot-3-ji-cheng-knife4j-4.1.3-yu-dao-de-wen-dang-qing-qiu-yi-chang-wen-ti/doc-error.png)

其实看控制台报错和网络请求就能看出来。请求都正常，控制台说 JSON 解析不了，再看 `/v3/api-docs`，这里返回的是一长串 Base64 数据。

我这里用的是网上的配置，把自定义的消息转换器放到了第一位。扩展了以后，返回的部分数据变成了 Base64，Knife4j 不能自动解析成 JSON。

解决方式很简单。我这个项目没必要扩展消息转换器，把下面这个扩展删了，用 Spring Boot 默认的就可以了。

![原配置在消息转换器列表开头加入了 MappingJackson2HttpMessageConverter](/images/posts/spring-boot-3-ji-cheng-knife4j-4.1.3-yu-dao-de-wen-dang-qing-qiu-yi-chang-wen-ti/message-converter.png)

多说一句，Knife4j 作为 Swagger 的增强版，配置的时候用配置文件和配置类都行。导入 Maven 依赖，再按项目需要做配置，开箱即用，非常方便。推荐使用 4.x，遵循 OpenAPI 3 规范的注解。

这是 Knife4j 官网的[快速开始](https://doc.xiaominfo.com/docs/quick-start)。
