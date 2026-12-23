import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StudioApp } from "@/components/studio/studio-app";
import { SITE_NAME, SITE_URL } from "@/lib/site-config";
import { TOOL_ROUTES, resolveRouteParams } from "@/lib/tool-routes";

interface ToolPageProps {
  params: Promise<{ suite: string; tool: string }>;
}

export function generateStaticParams() {
  return TOOL_ROUTES.map((route) => ({
    suite: route.segmentSuite,
    tool: route.segmentTool,
  }));
}

export async function generateMetadata({ params }: ToolPageProps): Promise<Metadata> {
  const { suite, tool } = await params;
  const resolved = resolveRouteParams(suite, tool);
  if (!resolved) {
    return {};
  }

  return {
    title: resolved.seoTitle,
    description: resolved.seoDescription,
    alternates: {
      canonical: resolved.path,
    },
    openGraph: {
      title: `${resolved.seoTitle} | ${SITE_NAME}`,
      description: resolved.seoDescription,
      url: `${SITE_URL}${resolved.path}`,
      siteName: SITE_NAME,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${resolved.seoTitle} | ${SITE_NAME}`,
      description: resolved.seoDescription,
    },
  };
}

export default async function ToolRoutePage({ params }: ToolPageProps) {
  const { suite, tool } = await params;
  const resolved = resolveRouteParams(suite, tool);
  if (!resolved) {
    notFound();
  }

  return <StudioApp initialSuite={resolved.suite} initialTool={resolved.tool} />;
}
