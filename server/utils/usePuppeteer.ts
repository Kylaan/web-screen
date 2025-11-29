// server/utils/usePuppeteer.ts
import process from 'node:process'
import { existsSync } from 'node:fs'
const chromeOptions = {
  headless: true,
  defaultViewport: {
    width: 1920,
    height: 1080,
    deviceScaleFactor: 3,
  },
}

export async function usePuppeteer() {
  const isDev = process.env.NODE_ENV === 'development'
  const puppeteer = await import('puppeteer-core')

  // 暂时不使用
  // const useBrowserless = !!process.env.BLESS_TOKEN
  // if (useBrowserless) {
  //   // 👉 远程 browserless.io
  //   return puppeteer.connect({
  //     browserWSEndpoint: `wss://production-sfo.browserless.io?token=${process.env.BLESS_TOKEN}`,
  //   })
  // }

  if (isDev) {
    // 👉 本地开发用系统 Chrome
    let executablePath = ''
    if (process.platform === 'win32') {
      const possiblePaths = [
        'C:/Program Files/Google/Chrome/Application/chrome.exe',
        'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
        `${process.env.LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`,
        'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
        'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      ]
      executablePath = possiblePaths.find(path => existsSync(path)) || ''
    }
    else if (process.platform === 'linux') {
      executablePath = '/usr/bin/google-chrome'
    }
    else {
      executablePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    }

    if (executablePath) {
      return puppeteer.launch({
        executablePath,
        ...chromeOptions,
      })
    }

    // 尝试使用完整版 puppeteer (自带 Chromium)
    try {
      const { default: fullPuppeteer } = await import('puppeteer')
      return fullPuppeteer.launch({
        ...chromeOptions,
      })
    }
    catch (error) {
      console.error('Failed to launch local browser:', error)
    }
  }

  // 👉 Serverless 环境 (Netlify)
  const chromium = await import('@sparticuz/chromium')
  return puppeteer.launch({
    args: chromium.default.args,
    executablePath: await chromium.default.executablePath(),
    ...chromeOptions,
  })
}
