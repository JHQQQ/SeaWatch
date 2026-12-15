<template>
  <div class="brand">
    <svg
      width="40"
      height="40"
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
    >
      <path d="M4 17a16 16 0 0 1 32 0Q28 22 20 17T4 17" fill="#65e7e4" />
      <path
        v-for="y in [24, 31]"
        :d="'M4 ' + y + 'q8 -5 16 0t16 0'"
        stroke="currentColor"
        stroke-width="4"
        stroke-linecap="round"
      /></svg
    >SeaWatch
  </div>
</template>
