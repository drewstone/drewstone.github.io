import type { APIRoute, GetStaticPaths } from 'astro'
import { renderOgPng, type OgInput } from '../../../tools/og-render'
import { socialCovers } from '../../lib/social-images'

export const getStaticPaths: GetStaticPaths = async () =>
  [...await socialCovers()].map(([slug, cover]) => ({ params: { slug }, props: { cover } }))

export const GET: APIRoute = async ({ props }) => {
  const { cover } = props as { cover: OgInput }
  return new Response(new Uint8Array(await renderOgPng(cover)), {
    headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=3600' },
  })
}
