import { mount } from "svelte";
import App from "./App.svelte";
import "./app.css";

const target = document.getElementById("app");
mount(App, { target });
target.querySelector(".initial-guide")?.remove();
document.getElementById("workshop-loader")?.remove();
