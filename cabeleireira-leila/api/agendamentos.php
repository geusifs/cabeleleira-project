<?php
/**
 * API de agendamentos - Cabeleireira Leila
 *
 *  GET  ?ocupados=1&data=AAAA-MM-DD   -> horários já ocupados no dia
 *  GET  ?telefone=11999999999         -> agendamentos futuros do telefone
 *  POST   {nome, telefone, email, servico, data, hora, observacoes}   -> insere
 *  PUT    {id, telefone, ...campos}                                   -> altera
 *  PUT    {id, telefone, status:"cancelado"}                          -> cancela
 *
 * Variáveis de ambiente (Vercel): SUPABASE_URL e SUPABASE_SERVICE_KEY
 */

date_default_timezone_set('America/Sao_Paulo');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

const SERVICOS_VALIDOS = ['corte', 'escova', 'coloracao', 'hidratacao', 'alisamento', 'manicure', 'sobrancelha', 'maquiagem'];
const HORAS_VALIDAS = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'];

function responder($codigo, $dados)
{
    http_response_code($codigo);
    echo json_encode($dados, JSON_UNESCAPED_UNICODE);
    exit;
}

function supabase($metodo, $caminho, $corpo = null)
{
    $base = rtrim((string) getenv('SUPABASE_URL'), '/');
    $chave = (string) getenv('SUPABASE_SERVICE_KEY');
    if ($base === '' || $chave === '') {
        responder(500, ['erro' => 'O servidor ainda não está configurado com as chaves do Supabase.']);
    }

    $cabecalhos = [
        'apikey: ' . $chave,
        'Content-Type: application/json',
        'Prefer: return=representation',
    ];
    // Chaves antigas (JWT) também vão no Authorization; chaves novas (sb_secret_...) só no apikey.
    if (strpos($chave, 'eyJ') === 0) {
        $cabecalhos[] = 'Authorization: Bearer ' . $chave;
    }

    $ch = curl_init($base . '/rest/v1/' . $caminho);
    curl_setopt_array($ch, [
        CURLOPT_CUSTOMREQUEST => $metodo,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER => $cabecalhos,
        CURLOPT_TIMEOUT => 10,
    ]);
    if ($corpo !== null) {
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($corpo, JSON_UNESCAPED_UNICODE));
    }
    $resposta = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($resposta === false) {
        responder(502, ['erro' => 'Não foi possível falar com o banco de dados.']);
    }
    return [$status, json_decode($resposta, true)];
}

function somente_digitos($valor)
{
    return preg_replace('/\D/', '', (string) $valor);
}

function data_valida($data)
{
    $d = DateTime::createFromFormat('Y-m-d', (string) $data);
    return $d && $d->format('Y-m-d') === $data;
}

/** Valida os campos do formulário e devolve [erro|null, dados limpos]. */
function validar_campos($in)
{
    $nome = trim((string) ($in['nome'] ?? ''));
    $telefone = somente_digitos($in['telefone'] ?? '');
    $email = trim((string) ($in['email'] ?? ''));
    $servico = (string) ($in['servico'] ?? '');
    $data = (string) ($in['data'] ?? '');
    $hora = (string) ($in['hora'] ?? '');
    $obs = trim((string) ($in['observacoes'] ?? ''));

    if (mb_strlen($nome) < 3 || mb_strlen($nome) > 100) return ['Informe o nome completo.', null];
    if (strlen($telefone) < 10 || strlen($telefone) > 11) return ['Informe o telefone com DDD.', null];
    if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) return ['E-mail inválido.', null];
    if (!in_array($servico, SERVICOS_VALIDOS, true)) return ['Serviço inválido.', null];
    if (!data_valida($data)) return ['Data inválida.', null];
    if ($data < date('Y-m-d')) return ['Escolha uma data a partir de hoje.', null];
    if ((int) date('w', strtotime($data)) === 0) return ['O salão não abre aos domingos.', null];
    if (!in_array($hora, HORAS_VALIDAS, true)) return ['Horário inválido.', null];

    return [null, [
        'nome' => $nome,
        'telefone' => $telefone,
        'email' => $email === '' ? null : $email,
        'servico' => $servico,
        'data' => $data,
        'hora' => $hora,
        'observacoes' => $obs === '' ? null : mb_substr($obs, 0, 300),
    ]];
}

function horario_ocupado($data, $hora, $ignorarId = null)
{
    $q = 'agendamentos?select=id&status=eq.agendado&data=eq.' . $data . '&hora=eq.' . rawurlencode($hora);
    if ($ignorarId) $q .= '&id=neq.' . $ignorarId;
    [, $linhas] = supabase('GET', $q);
    return !empty($linhas);
}

$metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$entrada = json_decode(file_get_contents('php://input') ?: '[]', true);
if (!is_array($entrada)) $entrada = [];

/* ---------------- GET ---------------- */
if ($metodo === 'GET') {
    if (isset($_GET['ocupados'])) {
        $data = (string) ($_GET['data'] ?? '');
        if (!data_valida($data)) responder(400, ['erro' => 'Data inválida.']);
        [$st, $linhas] = supabase('GET', 'agendamentos?select=hora&status=eq.agendado&data=eq.' . $data);
        if ($st >= 400) responder(500, ['erro' => 'Não foi possível consultar os horários.']);
        responder(200, array_column($linhas, 'hora'));
    }

    $telefone = somente_digitos($_GET['telefone'] ?? '');
    if (strlen($telefone) < 10 || strlen($telefone) > 11) responder(400, ['erro' => 'Informe o telefone com DDD.']);
    $q = 'agendamentos?select=id,nome,telefone,email,servico,data,hora,observacoes,status'
       . '&status=eq.agendado&telefone=eq.' . $telefone
       . '&data=gte.' . date('Y-m-d') . '&order=data.asc,hora.asc';
    [$st, $linhas] = supabase('GET', $q);
    if ($st >= 400) responder(500, ['erro' => 'Não foi possível buscar os agendamentos.']);
    responder(200, $linhas);
}

/* ---------------- POST (inserir) ---------------- */
if ($metodo === 'POST') {
    [$erro, $dados] = validar_campos($entrada);
    if ($erro) responder(422, ['erro' => $erro]);
    if (horario_ocupado($dados['data'], $dados['hora'])) {
        responder(409, ['erro' => 'Esse horário já foi reservado. Escolha outro.']);
    }
    $dados['status'] = 'agendado';
    [$st, $res] = supabase('POST', 'agendamentos', $dados);
    if ($st === 409) responder(409, ['erro' => 'Esse horário acabou de ser reservado. Escolha outro.']);
    if ($st >= 400) responder(500, ['erro' => 'Não foi possível salvar o agendamento.']);
    responder(201, $res[0] ?? $dados);
}

/* ---------------- PUT (alterar ou cancelar) ---------------- */
if ($metodo === 'PUT') {
    $id = (string) ($entrada['id'] ?? '');
    $telefone = somente_digitos($entrada['telefone'] ?? '');
    if (!preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i', $id)) {
        responder(400, ['erro' => 'Agendamento inválido.']);
    }

    // só altera se o telefone bater com o do agendamento
    [, $atual] = supabase('GET', 'agendamentos?select=id&id=eq.' . $id . '&telefone=eq.' . $telefone . '&status=eq.agendado');
    if (empty($atual)) responder(404, ['erro' => 'Agendamento não encontrado.']);

    if (($entrada['status'] ?? '') === 'cancelado') {
        $mudancas = ['status' => 'cancelado'];
    } else {
        [$erro, $mudancas] = validar_campos($entrada);
        if ($erro) responder(422, ['erro' => $erro]);
        if (horario_ocupado($mudancas['data'], $mudancas['hora'], $id)) {
            responder(409, ['erro' => 'Esse horário já foi reservado. Escolha outro.']);
        }
        unset($mudancas['telefone']); // o telefone não muda
    }
    $mudancas['atualizado_em'] = gmdate('c');

    [$st, $res] = supabase('PATCH', 'agendamentos?id=eq.' . $id . '&telefone=eq.' . $telefone, $mudancas);
    if ($st === 409) responder(409, ['erro' => 'Esse horário acabou de ser reservado. Escolha outro.']);
    if ($st >= 400) responder(500, ['erro' => 'Não foi possível alterar o agendamento.']);
    responder(200, $res[0] ?? $mudancas);
}

responder(405, ['erro' => 'Método não permitido.']);
