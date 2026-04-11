import os
import logging
from ..config import settings

# Robust import for different SDK versions
try:
    from mistralai import Mistral
except ImportError:
    try:
        from mistralai.client import Mistral
    except ImportError:
        try:
            from mistralai.client import MistralClient as Mistral
        except ImportError as e:
            class Mistral:
                def __init__(self, *args, **kwargs):
                    raise ImportError(f"Could not locate Mistral client in 'mistralai' package. Details: {e}")

mistral_client = Mistral(api_key=settings.MISTRAL_API_KEY)
