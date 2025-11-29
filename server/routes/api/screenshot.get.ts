import { Buffer } from 'node:buffer'
import process from 'node:process'
import { createError, defineEventHandler, getQuery } from 'h3'
import { usePuppeteer } from '../../utils/usePuppeteer'

export function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const config = query.config
  if (!config) {
    throw createError({ statusCode: 400, statusMessage: 'Missing config param' })
  }

  const isDev = process.env.NODE_ENV === 'development'
  const useBrowserless = !!process.env.BLESS_TOKEN
  const useOrigin = process.env.ORIGIN === 'true'
  const host = event.node.req.headers.host || `localhost:${process.env.PORT || 3000}`

  // 目标地址：无论是开发环境还是 VPS 生产环境，都访问本机服务
  const target = `http://${host}?config=${config}`

  try {
    let screenshot: any

    if (useOrigin) {
      // 🔹 使用 https://github.com/ryanuo/screenshot 接口截图
      const originTarget = `https://mts.ryanuo.cc?config=${config}`
      const url = `https://sc27.netlify.app/.netlify/functions/screenshot?url=${originTarget}`
      const response = await fetch(url, { method: 'GET' })

      if (!response.ok) {
        throw new Error(`screenshot failed: ${response.status} ${response.statusText}`)
      }

      const arrayBuffer = await response.arrayBuffer()
      screenshot = Buffer.from(arrayBuffer)
    }
    else if (useBrowserless) {
      // 🔹 Browserless 截图
      const TOKEN = process.env.BLESS_TOKEN
      const url = `https://production-sfo.browserless.io/screenshot?token=${TOKEN}`
      const headers = {
        'Cache-Control': 'no-cache',
        'Content-Type': 'application/json',
      }
      const data = {
        url: target,
        options: {
          fullPage: true,
          type: 'png',
        },
      }

      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        throw new Error(`Browserless screenshot failed: ${response.status} ${response.statusText}`)
      }

      const arrayBuffer = await response.arrayBuffer()
      screenshot = Buffer.from(arrayBuffer)
    }
    else {
      // 🔹 本地/Serverless Puppeteer (默认)
      const browser = await usePuppeteer()
      const page = await browser.newPage()
      await page.setViewport({
        width: 1920,
        height: 1080,
        deviceScaleFactor: 3,
      })
      await page.goto(target, { waitUntil: 'networkidle2', timeout: 60000 })
      await page.waitForNetworkIdle()
      await sleep(2000)

      screenshot = await page.screenshot({ type: 'png' })
      await browser.close()
    }

    event.node.res.setHeader('Content-Type', 'image/png')
    return screenshot
  }
  catch (err: any) {
    console.error('Screenshot failed:', err)
    throw createError({ statusCode: 500, statusMessage: 'Screenshot failed' })
  }
})
