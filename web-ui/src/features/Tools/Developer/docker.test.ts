import { parse } from 'yaml';

import { composeToRun, runToCompose } from './docker';

describe('docker run → compose', () => {
  it('maps the common flags, keeping the command after the image', () => {
    const result =
      runToCompose(`docker run -d --rm --name web -p 8080:80 -p443:443 -v "$PWD/html:/usr/share/nginx/html:ro" \\
      -e TZ=America/Sao_Paulo --env=DEBUG=1 --restart unless-stopped -it --network host nginx:1.27 nginx -g 'daemon off;'`);

    expect(result.ok).toBe(true);

    const doc = parse(result.ok ? result.output : '') as { services: Record<string, Record<string, unknown>> };

    expect(doc.services.web).toEqual({
      image: 'nginx:1.27',
      container_name: 'web',
      ports: ['8080:80', '443:443'],
      volumes: ['$PWD/html:/usr/share/nginx/html:ro'],
      environment: ['TZ=America/Sao_Paulo', 'DEBUG=1'],
      restart: 'unless-stopped',
      stdin_open: true,
      tty: true,
      network_mode: 'host',
      command: ['nginx', '-g', 'daemon off;'],
    });
    expect(result.ok && result.skipped).toEqual(['--rm']);
  });

  it('declares named networks as external and reports unsupported flags', () => {
    const result = runToCompose('docker container run --network backend --gpus all --mount type=tmpfs,dst=/x redis');
    const doc = parse(result.ok ? result.output : '') as Record<string, unknown>;

    expect(doc.networks).toEqual({ backend: { external: true } });
    expect(result.ok && result.skipped).toEqual(['--gpus all', '--mount type=tmpfs,dst=/x']);
    expect(result.ok && result.output).toContain('redis:');
  });

  it('rejects other commands', () => {
    expect(runToCompose('docker ps')).toEqual({ ok: false, error: 'notDockerRun' });
    expect(runToCompose('docker run -d')).toEqual({ ok: false, error: 'noImage' });
    expect(runToCompose("docker run 'oops")).toEqual({ ok: false, error: 'unterminated' });
  });
});

describe('compose → docker run', () => {
  it('turns each service into a command and reports keys without a flag', () => {
    const result = composeToRun(`services:
  db:
    image: postgres:18
    environment:
      POSTGRES_PASSWORD: secret
      PGDATA:
    ports: ["5432:5432"]
    volumes: [pgdata:/var/lib/postgresql/data]
    depends_on: [cache]
  cache:
    build: .
    command: ["redis-server", "--save", ""]
`);

    expect(result.ok && result.output).toContain(
      'docker run -d \\\n  --name db \\\n  -e POSTGRES_PASSWORD=secret \\\n  -e PGDATA',
    );
    expect(result.ok && result.output).toContain("redis-server --save ''");
    expect(result.ok && result.skipped).toEqual(['db.depends_on', 'cache.build', 'cache.build']);
  });

  it('round-trips a converted command', () => {
    const compose = runToCompose('docker run --name api -p 3000:3000 -e NODE_ENV=production node:24 node server.js');
    const back = composeToRun(compose.ok ? compose.output : '');

    expect(back.ok && back.output.replace(/ \\\n {2}/g, ' ')).toBe(
      'docker run -d --name api -p 3000:3000 -e NODE_ENV=production node:24 node server.js',
    );
  });

  it('rejects invalid files', () => {
    expect(composeToRun('services: [')).toEqual({ ok: false, error: 'invalidCompose' });
    expect(composeToRun('version: "3"')).toEqual({ ok: false, error: 'noServices' });
  });
});
