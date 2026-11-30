"use client";
import DeveloperShell from "@/components/Developer/DeveloperShell";
import { useCallback, useEffect, useState, Suspense } from 'react';

import FormButton from '@/components/Global/FormButton';
import { Icon } from '@/components/Global/Icon';
import ProjectCard from '@/components/Developer/ProjectCard';
import { ProjectType } from '@/types/Project';
import { Squares } from '@/components/Global/Squares';
import GuideCard from '@/components/Global/GuideCard';
import NewDeveloperForm from '@/components/Developer/Modals/Forms/NewDeveloper';
import LinkButton from '@/components/Global/LinkButton';

import AnalyticsGroup from '@/components/Developer/AnalyticsGroup';
import DeveloperHomeOverview from '@/components/Developer/DeveloperHomeOverview';
import RecentSubmissions from '@/components/Developer/RecentSubmissions';
import AnalyticsCharts from '@/components/Charts/AnalyticsCharts';
import DashboardTabs from '@/components/Developer/DashboardTabs';
import { SkeletonGrid, SkeletonMetricCard } from '@/components/Global/Skeleton';

const Developer = () => {
  const [projects, setProjects] = useState<ProjectType[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const loadProjects = useCallback(() => {
    fetch("/api/projects")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { projects?: ProjectType[] } | null) => {
        if (data?.projects) setProjects(data.projects);
      })
      .catch(() => {})
      .finally(() => setLoadingProjects(false));
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const [isCreateProjectModelOpen, setIsCreateProjectModelOpen] = useState(false);

  const projectsPanel = (
    <div className="relative min-w-0 rounded-3xl">
      <Squares parLength={100} />
      <div className="projects relative z-10 grid grid-cols-1 gap-card rounded-3xl bg-gradient-to-tr from-zinc-100 to-zinc-100/50 p-panel dark:from-zinc-950 from-80% to-20% dark:to-zinc-950/50">
        <div className="flex items-center justify-between gap-3">
          <div className="title text-xl font-bold">Projects</div>
          <FormButton type='button' variant='primary' onClick={() => setIsCreateProjectModelOpen(true)}>
            <Icon name="Plus" size={15} className="text-zinc-200 dark:text-zinc-800" />
            Add Project
          </FormButton>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {loadingProjects ? (
            <SkeletonGrid count={3} />
          ) : projects.length > 0 ? (
            projects.map((project) => (
              <ProjectCard
                key={project.id}
                id={project.id}
                name={project.name}
                slug={project.slug}
                description={project.description}
                user={project.user}
                forms={project.forms}
                formsCount={project.formsCount}
                submissionsCount={project.submissionsCount}
                endpoint={project.latestFormEndpoint}
                created={project.created}
                updated={project.updated}
                status={project.status}
                onChanged={loadProjects}
              />
            ))
          ) : (
            <div className="p-5 text-center text-zinc-500">No projects found. Please create a new project.</div>
          )}
        </div>
      </div>
    </div>
  );

  const resourcesStrip = (
    <section className="grid min-w-0 grid-cols-1 gap-3 rounded-3xl border border-zinc-100 bg-white p-5 dark:border-zinc-900 dark:bg-zinc-950 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="grid grid-cols-1 gap-0.5">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Quick start</h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Four steps from project to live form.</p>
        </div>
        <LinkButton href='/developer/forms' variant='secondary'>
          <Icon name="Rocket" size={15} className="text-zinc-400 dark:text-zinc-700" />
          Quick Start
        </LinkButton>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <GuideCard icon="FolderPlus" title="Create a Project" desc="Spin up a new project to modularize and manage your forms." />
        <GuideCard icon="SquareCode" color='pink' title="Add Dynamic Forms" desc="Design and deploy robust forms inside your project." />
        <GuideCard icon="Code2" color='orange' title="Integrate API" desc="Plug your forms into any frontend using generated endpoints." />
        <GuideCard icon="BellDot" color='green' title="Email Notifications" desc="Get customizable alerts for every new submission." />
      </div>
    </section>
  );

  const tabs = [
    {
      id: "overview",
      label: "Overview",
      content: (
        <div className="grid min-w-0 grid-cols-1 gap-5">
          <AnalyticsGroup />
          <DeveloperHomeOverview />
          {resourcesStrip}
        </div>
      ),
    },
    { id: "analytics", label: "Analytics", content: <AnalyticsCharts scope="workspace" /> },
    {
      id: "activity",
      label: "Activity",
      content: (
        <div className="grid min-w-0 grid-cols-1 gap-5">
          <RecentSubmissions />
        </div>
      ),
    },
    { id: "projects", label: "Projects", content: projectsPanel },
  ];

  return (
    <DeveloperShell>
      {isCreateProjectModelOpen && (
        <NewDeveloperForm onClick={() => setIsCreateProjectModelOpen(false)} />
      )}
      <section className="dashboard min-w-0 rounded-3xl bg-white p-5 text-zinc-900 dark:bg-black dark:text-zinc-100 md:p-8">
        <Suspense fallback={<div className="grid grid-cols-1 gap-3"><SkeletonMetricCard /><SkeletonMetricCard /></div>}>
          <DashboardTabs tabs={tabs} />
        </Suspense>
      </section>
    </DeveloperShell>
  );
};

export default Developer;
