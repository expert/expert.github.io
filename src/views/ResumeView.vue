<script setup lang="ts">
import { computed } from 'vue'
import { DATA, yearsOf, type Track } from '@/data/resume'

const props = defineProps<{ track: Track }>()

const TRACKS: { id: Track; label: string; path: string; pdf: string }[] = [
  { id: 'games', label: 'Games & Technical Art', path: '/resume/', pdf: '/cv/Alexei-Cernobai-Game-Developer.pdf' },
  { id: 'fullstack', label: 'Full-Stack', path: '/resume/fullstack/', pdf: '/cv/Alexei-Cernobai-Full-Stack.pdf' },
]

const MAX_YEARS = 15

const profile = computed(() => DATA.cv[props.track])
const pdf = computed(() => TRACKS.find(track => track.id === props.track)!.pdf)

const work = computed(() =>
  DATA.work.map(job => ({
    ...job,
    period: `${job.start} – ${job.end ?? 'present'}`,
    points: [...(job.points.all ?? []), ...(job.points[props.track] ?? [])],
  }))
)

const recentWork = computed(() =>
  work.value
    .filter(job => Number(job.start) >= 2016)
    .sort((a, b) => Number(b.company === profile.value.lead) - Number(a.company === profile.value.lead))
)
const earlierWork = computed(() => work.value.filter(job => Number(job.start) < 2016))

const projects = computed(() =>
  profile.value.projects.map(title => DATA.projects.find(project => project.title === title)!)
)

const skillGroups = computed(() =>
  profile.value.skills
    .map(title => DATA.skillGroups.find(group => group.title === title)!)
    .map(group => ({
      title: group.title,
      skills: group.skills.map(skill => ({ name: skill.name, years: yearsOf(skill) })),
    }))
)

const links = [
  DATA.contact.social.LinkedIn,
  DATA.contact.social.Games,
  DATA.contact.social.Portfolio,
  DATA.contact.social.GitHub,
]

const bare = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
</script>

<template>
  <div class="cv">
    <nav class="cv-bar">
      <RouterLink
        v-for="option in TRACKS"
        :key="option.id"
        :to="option.path"
        :class="['cv-tab', { active: option.id === track }]"
      >
        {{ option.label }}
      </RouterLink>
      <a class="cv-download" :href="pdf" download>Download PDF</a>
    </nav>

    <article class="paper">
      <header class="head">
        <img class="photo" :src="DATA.avatarUrl" :alt="DATA.name" />
        <div>
          <h1>{{ DATA.name }}</h1>
          <p class="role">{{ profile.title }}</p>
          <p class="stack">{{ profile.stack }}</p>
          <ul class="contacts">
            <li>{{ DATA.location }} · Remote</li>
            <li><a :href="`mailto:${DATA.contact.email}`">{{ DATA.contact.email }}</a></li>
            <li><a :href="`tel:${DATA.contact.tel.replace(/\s/g, '')}`">{{ DATA.contact.tel }}</a></li>
            <li v-for="link in links" :key="link.url">
              <a :href="link.url">{{ bare(link.url) }}</a>
            </li>
          </ul>
        </div>
      </header>

      <p class="summary">{{ profile.summary }}</p>

      <div class="columns">
        <main>
          <section>
            <h2>Experience</h2>
            <div v-for="job in recentWork" :key="job.company" class="job">
              <div class="job-head">
                <h3>{{ job.title }} · <a :href="job.href">{{ job.company }}</a></h3>
                <span class="period">{{ job.period }}</span>
              </div>
              <ul>
                <li v-for="point in job.points" :key="point">{{ point }}</li>
              </ul>
            </div>
            <div class="job earlier">
              <h3>Earlier</h3>
              <p v-for="job in earlierWork" :key="job.company">
                <strong>{{ job.title }} · {{ job.company }}</strong>, {{ job.period }}. {{ job.description }}
              </p>
            </div>
          </section>

          <section>
            <h2>Selected projects</h2>
            <div v-for="project in projects" :key="project.title" class="project">
              <div class="job-head">
                <h3>{{ project.title }}</h3>
                <a v-if="project.href" :href="project.href">{{ bare(project.href) }}</a>
              </div>
              <p>{{ project.description }}</p>
              <p class="tech">{{ project.technologies.join(' · ') }}</p>
            </div>
          </section>
        </main>

        <aside>
          <section>
            <h2>Skills</h2>
            <p class="hint">years of use</p>
            <div v-for="group in skillGroups" :key="group.title" class="skill-group">
              <h3>{{ group.title }}</h3>
              <div v-for="skill in group.skills" :key="skill.name" class="skill">
                <span class="skill-name">{{ skill.name }}</span>
                <span class="skill-years">{{ skill.years }}</span>
                <span class="skill-bar">
                  <span :style="{ width: `${Math.min(skill.years / MAX_YEARS, 1) * 100}%` }" />
                </span>
              </div>
            </div>
          </section>

          <section>
            <h2>Languages</h2>
            <p v-for="language in DATA.languages" :key="language.name" class="line">
              <strong>{{ language.name }}</strong> · {{ language.level }}
            </p>
          </section>

          <section>
            <h2>Education</h2>
            <p v-for="school in DATA.education" :key="school.school" class="line">
              <strong>{{ school.degree }}</strong><br />
              {{ school.school }}, {{ school.start }} – {{ school.end }}
            </p>
          </section>
        </aside>
      </div>
    </article>
  </div>
</template>

<style scoped>
.cv {
  --accent: #3b34c2;
  --accent-soft: #eceafb;
  --bar: linear-gradient(90deg, #3b34c2, #0ea5c6);
  position: relative;
  z-index: 10;
  min-height: 100dvh;
  padding: 88px 16px 64px;
  background: #e7e5e1;
  color: #1c1c1e;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif;
}

.cv-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  max-width: 210mm;
  margin: 0 auto 16px;
}

.cv-tab,
.cv-download {
  padding: 8px 14px;
  border-radius: 999px;
  font-size: 14px;
  background: #fff;
  color: #1c1c1e;
}

.cv-tab.active {
  background: #1c1c1e;
  color: #fff;
}

.cv-download {
  margin-left: auto;
  background: var(--accent);
  color: #fff;
}

.paper {
  box-sizing: border-box;
  width: 210mm;
  max-width: 100%;
  min-height: 297mm;
  margin: 0 auto;
  padding: 13mm 14mm;
  background: #fff;
  box-shadow: 0 10px 40px rgb(0 0 0 / 0.12);
  font-size: 9.6pt;
  line-height: 1.42;
}

a {
  color: inherit;
  text-decoration: none;
}

.head {
  display: flex;
  gap: 7mm;
  align-items: center;
}

.photo {
  width: 30mm;
  height: 30mm;
  border-radius: 50%;
  object-fit: cover;
  flex: none;
}

h1 {
  margin: 0;
  font-size: 24pt;
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.1;
}

.role {
  margin: 2px 0 0;
  font-size: 13pt;
  font-weight: 600;
  color: var(--accent);
}

.stack {
  margin: 1px 0 0;
  color: #57534e;
}

.contacts {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 12px;
  margin: 6px 0 0;
  padding: 0;
  list-style: none;
  font-size: 8.6pt;
  color: #44403c;
}

.summary {
  margin: 6mm 0 5mm;
  font-size: 10pt;
}

.columns {
  display: grid;
  grid-template-columns: 1fr 52mm;
  gap: 8mm;
}

h2 {
  margin: 0 0 3mm;
  padding-bottom: 1mm;
  border-bottom: 1px solid #e7e5e4;
  font-size: 8.4pt;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--accent);
  break-after: avoid;
}

section + section {
  margin-top: 5mm;
}

h3 {
  margin: 0;
  font-size: 10pt;
  font-weight: 650;
}

.job,
.project {
  margin-bottom: 3.6mm;
  break-inside: avoid;
}

.job-head {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  align-items: baseline;
}

.job-head > a,
.period {
  flex: none;
  font-size: 8.6pt;
  color: #78716c;
}

.job ul {
  margin: 1mm 0 0;
  padding-left: 4mm;
}

.job li {
  margin-bottom: 0.6mm;
}

.job li::marker {
  color: var(--accent);
}

.earlier p,
.project p {
  margin: 0.8mm 0 0;
}

.tech {
  font-size: 8.4pt;
  color: #78716c;
}

.hint {
  margin: -2mm 0 2mm;
  font-size: 8pt;
  color: #a8a29e;
}

.skill-group {
  margin-bottom: 3mm;
  break-inside: avoid;
}

.skill-group h3 {
  margin-bottom: 1mm;
  font-size: 8.8pt;
}

.skill {
  display: grid;
  grid-template-columns: 1fr auto;
  column-gap: 6px;
  font-size: 8.6pt;
}

.skill-years {
  color: #78716c;
  font-variant-numeric: tabular-nums;
}

.skill-years::after {
  content: ' y';
}

.skill-bar {
  grid-column: 1 / -1;
  height: 3px;
  margin: 0.4mm 0 1.2mm;
  border-radius: 2px;
  background: var(--accent-soft);
}

.skill-bar span {
  display: block;
  height: 100%;
  border-radius: 2px;
  background: var(--bar);
}

.line {
  margin: 0 0 1.6mm;
  font-size: 8.8pt;
}

@media screen and (max-width: 760px) {
  .paper {
    padding: 20px;
  }

  .columns {
    grid-template-columns: 1fr;
  }

  .head {
    flex-direction: column;
    align-items: flex-start;
  }

  .job-head {
    flex-wrap: wrap;
  }
}

@media print {
  .cv {
    padding: 0;
    background: #fff;
  }

  .cv-bar {
    display: none;
  }

  .paper {
    width: auto;
    min-height: 0;
    padding: 0 14mm;
    box-shadow: none;
  }
}
</style>

<style>
@media print {
  @page {
    size: A4;
    margin: 12mm 0;
  }

  html,
  body {
    background: #fff !important;
  }

  body:has(.cv) canvas,
  body:has(.cv) .site-header {
    display: none !important;
  }
}
</style>
