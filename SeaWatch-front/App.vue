<script setup>
import {
  ref,
  shallowRef,
  computed,
  defineAsyncComponent,
  onMounted,
  onUnmounted,
  watch,
} from "vue";
import { LogOut, TriangleAlert, ChartNoAxesCombined } from "@lucide/vue";
import Brand from "./Brand.vue";
import Login from "./Login.vue";
import { parseObservations } from "./observations.js";
const Observations = defineAsyncComponent(() => import("./Observations.vue"));
const Alerts = defineAsyncComponent(() => import("./Alerts.vue"));
const dataset = shallowRef(null),
  busy = ref(false),
  error = ref(""),
  checking = ref(true);
const alerts = ref(location.hash === "#/alerts");
const title = computed(() =>
  !dataset.value
    ? "海洋浮标观测查询与异常预警分析系统登录"
    : alerts.value
      ? "海洋环境异常预警页面"
      : "浮标观测查询",
);
watch(title, (value) => (document.title = value + " · SeaWatch"), {
  immediate: true,
});

async function load(credentials) {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    const res = credentials
      ? await fetch("/api/login", {
          method: "POST",
          body: new URLSearchParams(credentials),
        })
      : await fetch("/api/session");
    if (res.status === 401) {
      error.value = "用户名或密码错误，请重新输入";
      return;
    }
    if (!res.ok) throw Error();
    if ((await res.text()) === "anonymous") return;
    const data = await fetch("/api/observations");
    if (!data.ok) throw Error();
    dataset.value = parseObservations(await data.text());
  } catch {
    error.value = "服务连接失败，请检查后端并重试";
  } finally {
    busy.value = false;
    checking.value = false;
  }
}
async function logout() {
  try {
    const res = await fetch("/api/logout", { method: "POST" });
    if (!res.ok) throw Error();
    dataset.value = null;
    error.value = "";
    location.hash = "#/";
  } catch {
    error.value = "退出失败，请检查连接后重试";
  }
}
async function checkSession() {
  if (!dataset.value || document.hidden) return;
  const current = dataset.value;
  try {
    const res = await fetch("/api/session");
    if (
      res.ok &&
      (await res.text()) === "anonymous" &&
      current === dataset.value
    ) {
      dataset.value = null;
      error.value = "登录已过期，请重新登录";
    }
  } catch {
    /* Retry at next check. */
  }
}
function changePage() {
  alerts.value = location.hash === "#/alerts";
  window.scrollTo(0, 0);
  checkSession();
}
let timer;
onMounted(() => {
  load();
  window.addEventListener("hashchange", changePage);
  document.addEventListener("visibilitychange", checkSession);
  timer = setInterval(checkSession, 60000);
});
onUnmounted(() => {
  window.removeEventListener("hashchange", changePage);
  document.removeEventListener("visibilitychange", checkSession);
  clearInterval(timer);
});
</script>
<template>
  <Login
    v-if="!dataset"
    :busy="busy || checking"
    :error="error"
    :title="title"
    @login="load"
  />
  <template v-else>
    <header>
      <nav>
        <Brand />
        <a href="#/" :aria-current="!alerts ? 'page' : undefined"
          ><ChartNoAxesCombined />观测查询</a
        >
        <a href="#/alerts" :aria-current="alerts ? 'page' : undefined"
          ><TriangleAlert />异常预警</a
        >
        <button class="logout" @click="logout"><LogOut />退出登录</button>
      </nav>
    </header>
    <p v-if="error" role="alert">{{ error }}</p>
    <KeepAlive>
      <component :is="alerts ? Alerts : Observations" :dataset="dataset" />
    </KeepAlive>
  </template>
</template>
<style src="./style.css"></style>
