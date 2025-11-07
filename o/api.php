<?php
/*
 * api.php — endpoint simples para interação com banco de dados e geração de respostas.
 *
 * Este script PHP utiliza SQLite para armazenar prompts e respostas do chat.
 * Quando um POST JSON com o campo "prompt" é recebido, ele salva o prompt
 * em banco, gera uma resposta simulada e devolve um JSON com o ID e a
 * resposta. Para uso real, substitua a geração de resposta pelo seu
 * modelo de IA ou serviço de backend.
 */

header('Content-Type: application/json; charset=utf-8');

// Utiliza o método HTTP
$method = $_SERVER['REQUEST_METHOD'];

// Abrir/ criar banco SQLite local
$dbPath = __DIR__ . DIRECTORY_SEPARATOR . 'database.db';
$pdo = new PDO('sqlite:' . $dbPath);
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

// Criar tabela se não existir
$pdo->exec('CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prompt TEXT NOT NULL,
  reply TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)');

// Processar requisição POST
if ($method === 'POST') {
    $data = json_decode(file_get_contents('php://input'), true);
    if (!isset($data['prompt']) || !is_string($data['prompt']) || trim($data['prompt']) === '') {
        http_response_code(400);
        echo json_encode(['error' => 'Parâmetro "prompt" ausente ou inválido.']);
        exit;
    }
    $prompt = trim($data['prompt']);
    // Geração de resposta simulada (substituir por chamada ao seu serviço de IA)
    $reply = 'Esta é uma resposta simulada para: ' . $prompt;
    // Inserir no banco
    $stmt = $pdo->prepare('INSERT INTO messages (prompt, reply) VALUES (:prompt, :reply)');
    $stmt->execute([':prompt' => $prompt, ':reply' => $reply]);
    $id = $pdo->lastInsertId();
    echo json_encode(['id' => (int)$id, 'reply' => $reply]);
    exit;
}

// Processar requisição GET opcional para listar mensagens
if ($method === 'GET') {
    // Retornar as últimas 50 mensagens
    $stmt = $pdo->query('SELECT id, prompt, reply, created_at FROM messages ORDER BY id DESC LIMIT 50');
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
    echo json_encode(['messages' => $rows]);
    exit;
}

// Para outros métodos
http_response_code(405);
echo json_encode(['error' => 'Método não permitido.']);
exit;