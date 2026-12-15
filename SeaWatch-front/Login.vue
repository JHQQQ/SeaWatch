<script setup>
import { ref } from "vue";
import {
  LockKeyhole,
  UserRound,
  Eye,
  EyeOff,
  ArrowRight,
  MapPin,
  Radio,
} from "@lucide/vue";
import Brand from "./Brand.vue";
defineProps({ busy: Boolean, error: String, title: String });
const emit = defineEmits(["login"]);
const username = ref(""),
  password = ref(""),
  show = ref(false);
</script>
<template>
  <div class="login-page">
    <div class="ocean">
      <Brand />
      <div class="station">
        <div class="caption"><Radio /> NOAA <span>/</span> NDBC</div>
        <div class="station-name">41049 号浮标</div>
        <div class="location"><MapPin />北大西洋 · 百慕大南侧</div>
      </div>
    </div>
    <div class="entry">
      <form @submit.prevent="emit('login', { username, password })">
        <div class="eyebrow">SEAWATCH</div>
        <h1>{{ title.slice(0, 9) }}<br />{{ title.slice(9) }}</h1>
        <label for="user">用户名</label>
        <div class="field">
          <UserRound /><input
            id="user"
            name="username"
            v-model.trim="username"
            autocomplete="username"
            placeholder="请输入用户名"
            maxlength="64"
            required
          />
        </div>
        <label for="pass">密码</label>
        <div class="field">
          <LockKeyhole /><input
            id="pass"
            name="password"
            v-model="password"
            :type="show ? 'text' : 'password'"
            autocomplete="current-password"
            placeholder="请输入密码"
            maxlength="128"
            required
          />
          <button
            type="button"
            :aria-label="show ? '隐藏密码' : '显示密码'"
            @click="show = !show"
          >
            <EyeOff v-if="show" /><Eye v-else />
          </button>
        </div>
        <p role="alert" v-if="error">{{ error }}</p>
        <button class="submit" :disabled="busy">
          {{ busy ? "连接中…" : "登录" }}<ArrowRight />
        </button>
      </form>
      <svg
        class="swell"
        aria-hidden="true"
        viewBox="0 0 600 140"
        preserveAspectRatio="none"
      >
        <path
          v-for="i in 21"
          :d="
            'M-10 ' +
            (42 + i * 5) +
            ' C160 ' +
            (208 - i * 3) +
            ' 400 ' +
            (-45 + i * 8) +
            ' 610 ' +
            (28 + i * 6)
          "
          fill="none"
          stroke="currentColor"
        />
      </svg>
    </div>
  </div>
</template>
<style scoped>
.login-page {
  min-height: 100svh;
  display: grid;
  grid-template-columns: 55% 45%;
  background: #fbfdff;
}
.ocean {
  background:
    linear-gradient(0deg, rgba(1, 24, 46, 0.83), transparent 30%),
    url("./assets/buoy.webp") center/cover;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  color: white;
  padding: clamp(30px, 4vw, 76px);
}
.caption,
.location,
.eyebrow,
.field {
  display: flex;
  align-items: center;
  gap: 10px;
}
.caption,
.eyebrow {
  font:
    700 13px Arial,
    sans-serif;
  letter-spacing: 2.6px;
}
.caption {
  color: #83f6ef;
}
.caption span {
  opacity: 0.65;
}
.caption svg {
  width: 22px;
  height: 22px;
}
.station-name {
  font-size: clamp(26px, 2.5vw, 46px);
  font-weight: 650;
  margin: 8px 0;
}
.location {
  color: #e2f1fd;
  font-size: 15px;
  gap: 6px;
}
.entry {
  position: relative;
  display: grid;
  align-items: center;
  justify-items: center;
  padding: 70px 0 100px;
}
.entry form {
  width: min(74%, 410px);
  z-index: 1;
  background: none;
  border: none;
  padding: 0;
  display: block;
  margin: 0;
}
.eyebrow {
  color: #087b94;
}
.eyebrow:before {
  content: "";
  width: 32px;
  height: 3px;
  background: #11b1b1;
  border-radius: 2px;
}
h1 {
  font-size: clamp(25px, 2.45vw, 36px);
  line-height: 1.42;
  margin: 15px 0 38px;
  color: #082d4c;
  letter-spacing: 0.02em;
}
label {
  display: block;
  font-size: 15px;
  font-weight: 600;
  margin: 22px 0 10px;
}
.field {
  background: white;
  border: 1px solid #cedbe6;
  border-radius: 10px;
  padding: 0 16px;
  color: #758da1;
  gap: 12px;
}
.field svg,
.submit svg {
  height: 20px;
  width: 20px;
}
.field:focus-within {
  border-color: #088da8;
  box-shadow: 0 0 0 3px #08a8c318;
}
.field input,
.field button {
  border: 0;
  background: none;
  outline: none;
  padding: 0;
  color: inherit;
}
.field input {
  flex: 1;
  min-width: 0;
  height: 52px;
  font-size: 15px;
  color: #153048;
}
.field input::placeholder {
  color: #889aab;
}
.field button {
  height: 44px;
}
.field button:focus-visible {
  outline: 2px solid #088da8;
}
.submit {
  width: 100%;
  background: linear-gradient(100deg, #00649b, #008e9d);
  height: 54px;
  margin-top: 34px;
  box-shadow: 0 9px 20px #066da32b;
  font-size: 17px;
  font-weight: 600;
  gap: 14px;
  letter-spacing: 0.12em;
  border-radius: 10px;
}
.swell {
  position: absolute;
  bottom: 0;
  width: 100%;
  height: min(16vh, 170px);
  color: #d6ebf4;
  pointer-events: none;
}
@media (max-width: 820px) {
  .login-page {
    grid-template-columns: 100%;
    grid-template-rows: clamp(160px, 31svh, 300px) auto;
  }
  .ocean {
    background-position: center 53%;
    padding: 20px;
    background-size: cover;
  }
  .ocean :deep(.brand) {
    font-size: 20px;
    gap: 5px;
  }
  .ocean :deep(.brand svg) {
    width: 30px;
    height: 30px;
  }
  .station {
    display: none;
  }
  .entry {
    align-items: start;
    padding: 36px 0 80px;
  }
  .entry form {
    width: min(86%, 410px);
  }
  .eyebrow {
    display: none;
  }
  h1 {
    margin: 0 0 24px;
    font-size: clamp(22px, 6.4vw, 29px);
  }
  .swell {
    height: 74px;
  }
}
</style>
