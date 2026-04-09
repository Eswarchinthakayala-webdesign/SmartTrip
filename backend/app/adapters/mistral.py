from mistralai.client import Mistral
from ..config import settings

mistral_client = Mistral(api_key=settings.MISTRAL_API_KEY)
