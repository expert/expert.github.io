<script setup lang="ts">
import { ref, watch } from "vue";
import { BriefcaseBusiness, Check, Copy, Download, Gamepad2, Github, Linkedin, Mail } from "lucide-vue-next";
import { DATA, yearsOf } from '@/data/resume.ts';
import { emphasize } from "@/lib/utils";
import { useJourneyStore } from "@/stores/journey";

const SKILL_COLUMNS = [
  { title: "Games & 3D", skills: ["Three.js / WebGL", "Blender", "GLSL shaders", "WebXR / A-Frame", "PixiJS"] },
  { title: "Full-stack", skills: ["TypeScript", "Node.js", "Vue / Nuxt", "React / Next.js", "Python / FastAPI", "Microservices"] },
]

const allSkills = DATA.skillGroups.flatMap(group => group.skills)

const skillColumns = SKILL_COLUMNS.map(column => ({
  title: column.title,
  skills: column.skills
    .map(name => allSkills.find(skill => skill.name === name)!)
    .map(skill => ({ name: skill.name, years: yearsOf(skill) }))
    .sort((a, b) => b.years - a.years),
}))

const aiTools = DATA.skillGroups.find(group => group.title === "AI in the workflow")!.skills.map(skill => skill.name)

const journeyStore = useJourneyStore()

const offices: Record<string, HTMLElement> = {}

watch(() => journeyStore.office, company => {
  if (company) {
    offices[company]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }
})

const selected = ref(DATA.projects[0].title)

const selectProject = (title: string) => {
  selected.value = title
  const { media } = DATA.projects.find(item => item.title === title)!
  if (media) {
    journeyStore.setMedia(media)
  }
}

const copied = ref(false)
const copyEmail = async () => {
  await navigator.clipboard.writeText(DATA.contact.email)
  copied.value = true
  setTimeout(() => (copied.value = false), 1600)
}

const contacts = [
  { link: DATA.contact.social.LinkedIn, icon: Linkedin },
  { link: DATA.contact.social.Games, icon: Gamepad2 },
  { link: DATA.contact.social.GitHub, icon: Github },
  { link: DATA.contact.social.Upwork, icon: BriefcaseBusiness },
]
</script>

<template>
  <section id="about" data-step="1" class="screen">
    <div class="panel">
      <p class="kicker">{{ DATA.section.about.title }}</p>
      <h2>{{ DATA.section.about.headline }}</h2>
      <div class="prose-text">
        <p v-for="paragraph in DATA.section.about.paragraphs" :key="paragraph" v-html="emphasize(paragraph)" />
      </div>
      <div class="skills">
        <div v-for="column in skillColumns" :key="column.title">
          <h3>{{ column.title }}</h3>
          <div v-for="skill in column.skills" :key="skill.name" class="skill">
            <span>{{ skill.name }}</span>
            <span class="years">{{ skill.years }} y</span>
          </div>
        </div>
      </div>
      <p class="ai">AI in my workflow: {{ aiTools.join(' · ') }}</p>
    </div>
  </section>

  <section id="education" data-step="2" class="screen">
    <div class="panel">
      <p class="kicker">{{ DATA.section.education.title }}</p>
      <h2>{{ DATA.section.education.headline }}</h2>
      <a v-for="education in DATA.education" :key="education.school" :href="education.href" target="_blank" class="school">
        <img :src="education.logoUrl" :alt="education.school" />
        <h3>{{ education.school }}</h3>
        <p>{{ education.degree }}</p>
        <p class="years">{{ education.start }} – {{ education.end }}</p>
      </a>
    </div>
  </section>

  <section id="experience" data-step="3" class="screen">
    <div class="panel long">
      <p class="kicker">{{ DATA.section.work.title }}</p>
      <h2>{{ DATA.section.work.headline }}</h2>
      <div class="scroller">
        <ol class="career">
          <li
            v-for="work in DATA.work"
            :key="work.company"
            :ref="item => offices[work.company] = item as HTMLElement"
            :class="{ now: !work.end, early: Number(work.start) < 2016, lit: journeyStore.office === work.company }"
            @mouseenter="journeyStore.setOffice(work.company)"
            @mouseleave="journeyStore.setOffice(null)"
          >
            <span class="when">{{ work.start }} – {{ work.end ?? 'now' }}</span>
            <div>
              <h3>
                {{ work.title }} ·
                <a :href="work.href" target="_blank">{{ work.company }}</a>
              </h3>
              <p v-if="Number(work.start) >= 2016" class="what">{{ work.description }}</p>
              <p v-if="Number(work.start) >= 2016" class="tags">{{ work.badges.join(' · ') }}</p>
            </div>
          </li>
        </ol>
      </div>
    </div>
  </section>

  <section id="projects" data-step="4" class="screen">
    <div class="panel">
      <p class="kicker">{{ DATA.section.projects.title }}</p>
      <h2>{{ DATA.section.projects.headline }}</h2>
      <div class="projects">
        <div v-for="item in DATA.projects" :key="item.title" :class="['project', { active: item.title === selected }]">
          <button class="project-head" :aria-expanded="item.title === selected" @click="selectProject(item.title)">
            <span>{{ item.title }}</span>
            <span class="years">{{ item.dates }}</span>
          </button>
          <div class="project-body">
            <div>
              <div class="project-text">
                <p>{{ item.description }}</p>
                <p class="tags">{{ item.technologies.join(' · ') }}</p>
                <div v-if="item.links.length" class="links">
                  <a v-for="link in item.links" :key="link.href" :href="link.href" target="_blank" class="btn btn-xs btn-outline">
                    {{ link.type }}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <section id="contact" data-step="5" class="screen">
    <div class="panel">
      <p class="kicker">{{ DATA.section.contact.title }}</p>
      <h2>{{ DATA.section.contact.headline }}</h2>
      <div class="prose-text">
        <p>Open to <strong>game developer</strong>, <strong>technical artist</strong> and <strong>full-stack</strong> roles. Remote, from Chișinău.</p>
      </div>
      <div class="email">
        <a :href="`mailto:${DATA.contact.email}`">
          <Mail :size="18" />
          {{ DATA.contact.email }}
        </a>
        <button aria-label="Copy email" @click="copyEmail">
          <component :is="copied ? Check : Copy" :size="16" />
          <span class="copy-label">{{ copied ? 'Copied' : 'Copy' }}</span>
        </button>
      </div>
      <div class="links contact-links">
        <a v-for="contact in contacts" :key="contact.link.url" :href="contact.link.url" target="_blank" class="btn btn-sm btn-outline">
          <component :is="contact.icon" :size="16" />
          {{ contact.link.name }}
        </a>
      </div>
      <div class="cv">
        <p class="cv-title">Download my resume</p>
        <div class="cv-buttons">
          <a href="/cv/Alexei-Cernobai-Game-Developer.pdf" download class="btn btn-sm btn-primary">
            <Download :size="16" />
            CV · Games
          </a>
          <a href="/cv/Alexei-Cernobai-Full-Stack.pdf" download class="btn btn-sm btn-primary">
            <Download :size="16" />
            CV · Full-stack
          </a>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.panel {
  max-height: 100%;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgb(255 255 255 / 0.2) transparent;
  width: min(560px, calc(100vw - 32px));
  margin-left: clamp(16px, 6vw, 96px);
  padding: 28px;
  border: 1px solid rgb(255 255 255 / 0.08);
  border-radius: 20px;
  background: rgb(6 8 20 / 0.62);
  backdrop-filter: blur(14px);
  color: #e5e7eb;
}

.panel.long {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding-right: 12px;
}

.scroller {
  min-height: 0;
  overflow-y: auto;
  padding-right: 12px;
  scrollbar-width: thin;
  scrollbar-color: rgb(255 255 255 / 0.18) transparent;
  mask-image: linear-gradient(to bottom, #000 calc(100% - 40px), transparent);
}

@media (max-width: 760px) {
  .panel,
  .panel.long {
    max-height: none;
    margin: 0 16px;
    padding: 20px;
    overflow: visible;
  }

  .scroller {
    overflow: visible;
    padding-right: 0;
    mask-image: none;
  }

  .scroller .career {
    padding-bottom: 0;
  }

  .email {
    gap: 8px;
    padding-left: 12px;
    font-size: 14px;
  }

  .email a {
    min-width: 0;
  }

  .copy-label {
    display: none;
  }
}

.scroller .career {
  padding-bottom: 40px;
}

.school {
  display: grid;
  gap: 4px;
  padding: 18px;
  border: 1px solid rgb(255 255 255 / 0.12);
  border-radius: 14px;
  font-size: 14px;
  color: #a1a1aa;
}

.school:hover {
  border-color: #67e8f9;
}

.school img {
  height: 64px;
  margin-bottom: 12px;
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff;
  justify-self: start;
}

.school h3 {
  font-size: 16px;
  font-weight: 600;
  color: #fff;
}

.kicker {
  font-size: 12px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #67e8f9;
}

h2 {
  text-wrap: balance;
  margin: 4px 0 18px;
  font-size: clamp(24px, 3vw, 34px);
  font-weight: 700;
  line-height: 1.15;
  color: #fff;
}

.prose-text {
  display: grid;
  gap: 12px;
  font-size: 15px;
  line-height: 1.6;
  color: #a1a1aa;
}

.prose-text :deep(strong) {
  font-weight: 600;
  color: #fff;
}

.skills {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px;
  margin-top: 22px;
  padding-top: 18px;
  border-top: 1px solid rgb(255 255 255 / 0.08);
  font-size: 14px;
}

.skill,
.project-head,
.email {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.skills h3 {
  margin-bottom: 6px;
  font-size: 12px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #67e8f9;
}

.skill {
  padding: 2px 0;
}

.ai {
  margin-top: 14px;
  font-size: 13px;
  color: #71717a;
}

.years {
  color: #71717a;
  font-variant-numeric: tabular-nums;
}

.career {
  position: relative;
  display: grid;
  gap: 18px;
  margin: 0;
  padding: 4px 0 0 24px;
  list-style: none;
}

.career::before {
  content: '';
  position: absolute;
  top: 10px;
  bottom: 6px;
  left: 7px;
  width: 1px;
  background: linear-gradient(#67e8f9, rgb(255 255 255 / 0.12));
}

.career li {
  position: relative;
  display: grid;
  grid-template-columns: 92px 1fr;
  gap: 12px;
}

.career li::before {
  content: '';
  position: absolute;
  top: 6px;
  left: -20px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #3f3f46;
}

.career li.now::before {
  background: #67e8f9;
  box-shadow: 0 0 0 4px rgb(103 232 249 / 0.2);
}

.career li.lit::before {
  background: #67e8f9;
  box-shadow: 0 0 0 4px rgb(103 232 249 / 0.2);
}

.career li.lit h3,
.career li.lit h3 a {
  color: #67e8f9;
}

.when {
  font-size: 13px;
  color: #71717a;
  font-variant-numeric: tabular-nums;
}

.career h3 {
  font-size: 15px;
  font-weight: 600;
  color: #fff;
}

.career h3 a {
  color: #67e8f9;
}

.what {
  margin-top: 4px;
  font-size: 14px;
  line-height: 1.55;
  color: #a1a1aa;
}

.early h3 {
  font-weight: 500;
  color: #a1a1aa;
}

.early h3 a {
  color: inherit;
}

@media (max-width: 760px) {
  .career li {
    grid-template-columns: 1fr;
    gap: 2px;
  }
}

.projects {
  display: grid;
  gap: 2px;
}

.project {
  border-radius: 10px;
  transition: background 0.3s;
}

.project.active {
  background: rgb(255 255 255 / 0.07);
}

.project-head {
  width: 100%;
  padding: 9px 12px;
  text-align: left;
  font-size: 15px;
  color: #a1a1aa;
  transition: color 0.2s;
}

.project-head:hover,
.project.active .project-head {
  color: #fff;
}

.project-body {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.35s cubic-bezier(0.65, 0, 0.35, 1);
}

.project.active .project-body {
  grid-template-rows: 1fr;
}

.project-body > div {
  overflow: hidden;
}

.project-text {
  padding: 0 12px 14px;
  font-size: 14px;
  line-height: 1.55;
  color: #d4d4d8;
}

.project-text .links {
  margin-top: 10px;
}

.tags {
  margin-top: 6px;
  font-size: 13px;
  color: #71717a;
}

.links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}

.contact-links {
  display: grid;
  grid-template-columns: repeat(4, auto);
  gap: 6px;
}

.contact-links .btn {
  gap: 6px;
  padding-inline: 10px;
  white-space: nowrap;
}

.cv {
  margin-top: 22px;
  padding-top: 18px;
  border-top: 1px solid rgb(255 255 255 / 0.08);
  text-align: center;
}

.cv-title {
  margin-bottom: 12px;
  font-size: 12px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #67e8f9;
}

.cv-buttons {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
}

.cv-buttons .btn {
  min-width: 150px;
}

@media (max-width: 760px) {
  .contact-links {
    display: flex;
  }

  .contact-links .btn,
  .cv-buttons .btn {
    flex: 1 1 auto;
    min-width: 0;
  }
}

.email {
  align-items: center;
  margin-top: 18px;
  padding: 6px 6px 6px 14px;
  border: 1px solid rgb(255 255 255 / 0.12);
  border-radius: 12px;
  font-size: 16px;
  color: #fff;
}

.email a,
.email button {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.email a:hover {
  color: #67e8f9;
}

.email button {
  gap: 6px;
  padding: 6px 10px;
  border-radius: 8px;
  font-size: 13px;
  color: #a1a1aa;
}

.email button:hover {
  background: rgb(255 255 255 / 0.08);
  color: #fff;
}
</style>
