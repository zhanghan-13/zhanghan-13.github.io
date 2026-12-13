---
id: "jie-jue-wei-fu-wu-duo-mo-kuai-kai-fa-zhong-quan-ju-yi-chang-chu-li-qi-bu-sheng-xiao-de-wen-ti"
title: "解决微服务多模块开发中全局异常处理器不生效的问题"
date: "2024-05-04"
excerpt: "多模块开发时，如果全局异常处理器写在另一个模块里，一直不生效，可以先看一下处理器所在的包在不在 Spring Boot 的扫描范围内。 如果已经引入了对应的模块，只是没扫描到，可以在启动类上加上下面的包扫描。 @SpringBootApplication(scanBasePackages = {\"c"
category: "后端"
tags: ["Spring Boot","微服务","异常处理"]
draft: false
---

多模块开发时，如果全局异常处理器写在另一个模块里，一直不生效，可以先看一下处理器所在的包在不在 Spring Boot 的扫描范围内。

如果已经引入了对应的模块，只是没扫描到，可以在启动类上加上下面的包扫描。

```java
@SpringBootApplication(scanBasePackages = {"com.community", "com.client.service", "com.ischool"})
```

这里会递归扫描子包，想要哪个模块被扫描到，加上包名就行。多个模块都命名为一样的包名我也没遇到过问题，但是还是建议按 `com.项目名.模块名` 这样命名，有区分度，更清晰，也不容易出现问题。
