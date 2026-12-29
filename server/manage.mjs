import { backup } from 'node:sqlite'
import { resolve } from 'node:path'
import { existsSync } from 'node:fs'
import { openStore, passwordHash, storage } from './store.mjs'
process.umask(0o077)
const { db, get, run, log } = openStore()
const [command, arg] = process.argv.slice(2)
try {
  if (command === 'backup') {
    const path = resolve(arg || storage + '/atlas-' + Date.now() + '.sqlite')
    if (existsSync(path)) throw Error('Такой файл уже существует')
    await backup(db, path)
    console.log('Копия сохранена в ' + path)
  } else {
    const email = arg?.trim().toLowerCase()
    if (
      !['admin', 'password'].includes(command) ||
      !email ||
      !/^\S+@\S+\.\S+$/.test(email) ||
      email.length > 200
    )
      throw Error('Укажите команду admin или password и почту пользователя')
    const user = get('SELECT id FROM users WHERE email=?', email)
    if (command === 'password' && !user) throw Error('Нет такого аккаунта')
    if (command === 'admin' && user)
      throw Error('Адрес уже занят. Выберите другой адрес или измените роль в админке.')
    let password = ''
    if (process.stdin.isTTY) {
      process.stdout.write('Пароль (не менее 12 символов) ')
      process.stdin.setRawMode(true)
      try {
        for await (const chunk of process.stdin) {
          const chars = chunk.toString()
          if (chars.includes('\x03')) throw Error('Отменено')
          for (const c of chars.split(/[\r\n]/)[0])
            password = c === '\x7f' ? password.slice(0, -1) : password + c
          if (/[\r\n]/.test(chars)) break
        }
      } finally {
        process.stdin.setRawMode(false)
        console.log()
      }
    } else {
      for await (const chunk of process.stdin) password += chunk.toString()
      password = password.replace(/[\r\n]+$/, '')
    }
    if (password.length < 12 || password.length > 128)
      throw Error('Нужен пароль длиной от 12 до 128 символов')
    const hash = await passwordHash(password)
    if (command === 'admin')
      run(
        "INSERT INTO users(email,name,hash,role,created) VALUES(?,'Администратор',?,'admin',?)",
        email,
        hash,
        Date.now(),
      )
    else {
      run('UPDATE users SET hash=? WHERE id=?', hash, user.id)
      run('DELETE FROM sessions WHERE owner=?', user.id)
    }
    log(null, command === 'admin' ? 'Создан администратор' : 'Обновлён пароль', email)
    console.log('Готово')
  }
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
} finally {
  db.close()
}
