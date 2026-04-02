import json, os, uuid, boto3, base64
from datetime import datetime

dynamodb = boto3.resource('dynamodb')
TABLE_NAME = os.environ['DYNAMODB_TABLE']
table = dynamodb.Table(TABLE_NAME)

def cors():
    return {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS'
    }

def resp(code, body):
    return {
        'statusCode': code,
        'headers': {**cors(), 'Content-Type': 'application/json'},
        'body': json.dumps(body)
    }

def lambda_handler(event, context):
    print("EVENT:", json.dumps(event))
    method = event.get('requestContext', {}).get('http', {}).get('method', '') or event.get('httpMethod', '')
    path = event.get('rawPath', event.get('path', ''))

    if method == 'OPTIONS':
        return {'statusCode': 200, 'headers': cors(), 'body': ''}

    try:
        if method == 'POST' and path.endswith('/upload'):
            body = json.loads(event.get('body') or '{}')
            return upload_image(body)
        elif method == 'GET' and path.endswith('/posts'):
            return get_posts()
        elif method == 'POST' and path.endswith('/posts'):
            body = json.loads(event.get('body') or '{}')
            return create_post(body)
        elif method == 'DELETE' and '/posts/' in path:
            return delete_post(path.split('/posts/')[-1])
        else:
            return resp(404, {'error': f'Not found: {method} {path}'})
    except Exception as e:
        import traceback; traceback.print_exc()
        return resp(500, {'error': str(e)})

def upload_image(body):
    """Store image as base64 data URL — no S3, no CORS issues ever."""
    img_b64 = body.get('image', '')
    ext = body.get('ext', 'jpg').lower()
    content_type = body.get('contentType', 'image/jpeg')

    # Return as a data URL that browsers can use directly in <img src="">
    data_url = f"data:{content_type};base64,{img_b64}"
    image_id = str(uuid.uuid4())

    # Store image separately so posts list scan stays fast
    img_table_name = os.environ.get('IMAGES_TABLE', TABLE_NAME + '-images')
    try:
        img_table = dynamodb.Table(img_table_name)
        img_table.put_item(Item={'id': image_id, 'dataUrl': data_url})
        image_url = f"__img__{image_id}"  # placeholder reference
    except Exception:
        # Fallback: just return the data URL directly (simplest nuclear option)
        return resp(200, {'imageUrl': data_url})

    return resp(200, {'imageUrl': data_url})

def get_posts():
    items = table.scan().get('Items', [])
    items.sort(key=lambda x: x.get('date', ''), reverse=True)
    return resp(200, {'items': items})

def create_post(body):
    if not body.get('title') or not body.get('caption'):
        return resp(400, {'error': 'title and caption required'})
    item = {
        'id': str(uuid.uuid4()),
        'title': body['title'],
        'caption': body['caption'],
        'region': body.get('region', 'World'),
        'imageUrl': body.get('imageUrl', ''),
        'date': body.get('date', datetime.utcnow().isoformat())
    }
    table.put_item(Item=item)
    return resp(201, item)

def delete_post(post_id):
    table.delete_item(Key={'id': post_id})
    return resp(200, {'deleted': post_id})