---
id: "guan-yu-spring-boot-bu-neng-zi-dong-feng-zhuang-json-shu-ju-de-wen-ti"
title: "关于 Spring Boot 不能自动封装 JSON 数据的问题"
date: "2023-12-11"
excerpt: "遇到个大无语事件，改了 3 个小时才把这个 bug 找出来。在前端传递 JSON 数据时，我们都是定义一个 DTO 来封装这个数据，但是这次死活封装不进去，如下图，好友信息一直为(null, null, null)，一度以为是框架出问题了。 后来才发现，@RequestBody 导成 Swagger"
category: "后端"
tags: ["Spring Boot","JSON","Swagger"]
draft: false
---

遇到个大无语事件，改了 3 个小时才把这个 bug 找出来。在前端传递 JSON 数据时，我们都是定义一个 DTO 来封装这个数据，但是这次死活封装不进去，如下图，好友信息一直为`(null, null, null)`，一度以为是框架出问题了。

![添加好友接口用 @RequestBody 接收 AddFriendsDTO](/images/posts/guan-yu-spring-boot-bu-neng-zi-dong-feng-zhuang-json-shu-ju-de-wen-ti/dto.png)

**后来才发现，`@RequestBody` 导成 Swagger 包下面的了。** 它是用来描述请求体的，两个注解名字一样，看方法签名还真看不出来。

导错的是这个包。

```java
import io.swagger.v3.oas.annotations.parameters.RequestBody;
```

把上面那个 import 换成 [Spring MVC 的 `@RequestBody`](https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-methods/requestbody.html)，请求体里的 JSON 就能封装到 DTO 里了。

```java
import org.springframework.web.bind.annotation.RequestBody;
```

如果还需要给接口文档加上请求体描述，可以把 Swagger 的注解写成全限定名，两个一起用。

```java
@PostMapping
@Operation(summary = "添加好友")
public Result<Object> add(
    @io.swagger.v3.oas.annotations.parameters.RequestBody(description = "要添加好友的相关信息")
    @RequestBody AddFriendsDTO addFriendsDTO) {
    friendService.addFriend(addFriendsDTO);
    return Result.success();
}
```
