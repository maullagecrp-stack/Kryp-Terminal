import fs from 'node:fs';
import path from 'node:path';
import { Packer } from 'docx';
import { buildTechnicalDoc, buildUserManualDoc } from '../src/lib/docGenerator';

async function main() {
  const rootDir = process.cwd();
  const outputDirs = [path.join(rootDir, 'docs'), path.join(rootDir, 'public', 'docs')];

  for (const dir of outputDirs) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const techDoc = buildTechnicalDoc();
  const userDoc = buildUserManualDoc();

  const techBuffer = await Packer.toBuffer(techDoc);
  const userBuffer = await Packer.toBuffer(userDoc);

  for (const dir of outputDirs) {
    fs.writeFileSync(path.join(dir, 'Documentacao_Tecnica_CryptoTrack.docx'), techBuffer);
    fs.writeFileSync(path.join(dir, 'Manual_do_Usuario_CryptoTrack.docx'), userBuffer);
  }

  console.log('Arquivos Word gerados com sucesso:');
  console.log('- docs/Documentacao_Tecnica_CryptoTrack.docx (' + techBuffer.length + ' bytes)');
  console.log('- docs/Manual_do_Usuario_CryptoTrack.docx (' + userBuffer.length + ' bytes)');
}

main().catch((err) => {
  console.error('Erro ao gerar documentação Word:', err);
  process.exit(1);
});
